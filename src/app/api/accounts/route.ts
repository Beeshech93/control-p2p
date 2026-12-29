import Decimal from "decimal.js";
import { NextResponse, type NextRequest } from "next/server";
import { requireAuthenticatedUser } from "@/lib/api-auth";
import { bankAccountSchema, capitalMovementSchema } from "@/lib/validation";
import { validateBalancedEntries } from "@/lib/financial-engine";

export async function GET() {
  const auth = await requireAuthenticatedUser("accounts-get", 90);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabase, user } = auth;

  const [accountsRes, txRes, entriesRes] = await Promise.all([
    supabase
      .from("capital_accounts")
      .select("*")
      .eq("user_id", user.id)
      .order("code", { ascending: true }),
    supabase
      .from("ledger_transactions")
      .select("*")
      .eq("user_id", user.id)
      .order("transaction_date", { ascending: false })
      .limit(100),
    supabase
      .from("ledger_entries")
      .select("*, capital_accounts(code, name, account_type, currency)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  if (accountsRes.error) {
    return NextResponse.json({ error: accountsRes.error.message }, { status: 500 });
  }

  return NextResponse.json({
    accounts: accountsRes.data ?? [],
    ledgerTransactions: txRes.data ?? [],
    ledgerEntries: entriesRes.data ?? [],
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedUser("accounts-post", 30);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabase, user } = auth;

  const body = await request.json().catch(() => null);
  const action = body?.action as string | undefined;

  if (action === "CREATE_BANK") {
    const parsed = bankAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos de cuenta bancaria inválidos.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const { name, code, institution_name, account_number_masked, currency, opening_balance } =
      parsed.data;

    const { data: account, error } = await supabase
      .from("capital_accounts")
      .insert({
        user_id: user.id,
        code,
        name,
        account_type: "BANK_HTG",
        currency: currency.toUpperCase(),
        institution_name,
        account_number_masked: account_number_masked ?? null,
        is_system: false,
        current_balance: new Decimal(opening_balance).toFixed(8),
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "BANK_ACCOUNT_CREATED",
      entity_type: "capital_accounts",
      entity_id: account.id,
      metadata: { name, institution_name, opening_balance },
    });

    return NextResponse.json({ account }, { status: 201 });
  }

  // Record balanced double-entry capital movement
  const parsed = capitalMovementSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Movimiento de capital inválido.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const amount = new Decimal(input.amount_htg);

  // Resolve default system accounts
  const { data: userAccounts } = await supabase
    .from("capital_accounts")
    .select("*")
    .eq("user_id", user.id);

  const byId = new Map((userAccounts ?? []).map((a) => [a.id, a]));
  const cashAccount = (userAccounts ?? []).find((a) => a.account_type === "CASH_HTG");
  const equityAccount = (userAccounts ?? []).find((a) => a.account_type === "EQUITY_OPENING");

  const debitAccount =
    (input.to_account_id ? byId.get(input.to_account_id) : undefined) || cashAccount;
  const creditAccount =
    (input.from_account_id ? byId.get(input.from_account_id) : undefined) || equityAccount;

  if (!debitAccount || !creditAccount) {
    return NextResponse.json(
      { error: "No se encontraron las cuentas contables requeridas." },
      { status: 400 }
    );
  }

  const entries = [
    {
      account_id: debitAccount.id,
      entry_side: "DEBIT" as const,
      amount_htg: amount.toFixed(8),
      description: input.description,
    },
    {
      account_id: creditAccount.id,
      entry_side: "CREDIT" as const,
      amount_htg: amount.toFixed(8),
      description: input.description,
    },
  ];

  const validation = validateBalancedEntries(entries);
  if (!validation.balanced) {
    return NextResponse.json(
      { error: "La transacción contable no está cuadrada (Débito ≠ Crédito)." },
      { status: 400 }
    );
  }

  const txDate = input.transaction_date || new Date().toISOString();

  const { data: tx, error: txError } = await supabase
    .from("ledger_transactions")
    .insert({
      user_id: user.id,
      transaction_type: input.movement_type,
      description: input.description,
      transaction_date: txDate,
      total_debit_htg: validation.totalDebit,
      total_credit_htg: validation.totalCredit,
      metadata: {
        debitAccountCode: debitAccount.code,
        creditAccountCode: creditAccount.code,
      },
    })
    .select("*")
    .single();

  if (txError || !tx) {
    return NextResponse.json(
      { error: txError?.message || "Error al crear la transacción contable." },
      { status: 500 }
    );
  }

  await supabase.from("ledger_entries").insert(
    entries.map((e) => ({
      user_id: user.id,
      ledger_transaction_id: tx.id,
      account_id: e.account_id,
      entry_side: e.entry_side,
      amount_htg: e.amount_htg,
      description: e.description,
    }))
  );

  // Update account balances atomically in app layer
  const newDebitBal = new Decimal(debitAccount.current_balance || 0).plus(amount);
  await supabase
    .from("capital_accounts")
    .update({ current_balance: newDebitBal.toFixed(8) })
    .eq("id", debitAccount.id);

  if (creditAccount.id !== equityAccount?.id) {
    const newCreditBal = new Decimal(creditAccount.current_balance || 0).minus(amount);
    await supabase
      .from("capital_accounts")
      .update({ current_balance: newCreditBal.toFixed(8) })
      .eq("id", creditAccount.id);
  } else {
    const newEquityBal = new Decimal(creditAccount.current_balance || 0).plus(amount);
    await supabase
      .from("capital_accounts")
      .update({ current_balance: newEquityBal.toFixed(8) })
      .eq("id", creditAccount.id);
  }

  await supabase.from("audit_logs").insert({
    user_id: user.id,
    action: `LEDGER_${input.movement_type}`,
    entity_type: "ledger_transactions",
    entity_id: tx.id,
    metadata: {
      amount_htg: amount.toFixed(2),
      description: input.description,
    },
  });

  return NextResponse.json({ transaction: tx }, { status: 201 });
}
