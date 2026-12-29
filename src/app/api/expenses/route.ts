import Decimal from "decimal.js";
import { NextResponse, type NextRequest } from "next/server";
import { requireAuthenticatedUser } from "@/lib/api-auth";
import { expenseSchema } from "@/lib/validation";
import { convertToHtg } from "@/lib/financial-engine";

export async function GET() {
  const auth = await requireAuthenticatedUser("expenses-get", 90);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabase, user } = auth;

  const { data, error } = await supabase
    .from("expenses")
    .select("*")
    .eq("user_id", user.id)
    .order("expense_date", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ expenses: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedUser("expenses-post", 30);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabase, user } = auth;

  const body = await request.json().catch(() => null);
  const parsed = expenseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Datos de gasto inválidos.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const conv = convertToHtg({
    amount: input.amount_original,
    currency: input.currency,
    exchangeRateToHtg: input.exchange_rate_to_htg,
  });
  const amountHtg = new Decimal(conv.totalHtg);
  const expDate = input.expense_date || new Date().toISOString();

  // Create balanced double-entry ledger transaction for expense
  const { data: accounts } = await supabase
    .from("capital_accounts")
    .select("*")
    .eq("user_id", user.id);

  const feeAccount = (accounts ?? []).find((a) => a.account_type === "FEE_EXPENSE");
  const paidFrom =
    (input.paid_from_account_id
      ? (accounts ?? []).find((a) => a.id === input.paid_from_account_id)
      : null) || (accounts ?? []).find((a) => a.account_type === "CASH_HTG");

  let ledgerTxId: string | null = null;
  if (feeAccount && paidFrom) {
    const { data: tx } = await supabase
      .from("ledger_transactions")
      .insert({
        user_id: user.id,
        transaction_type: "EXPENSE",
        description: `Gasto: ${input.description}`,
        transaction_date: expDate,
        total_debit_htg: amountHtg.toFixed(8),
        total_credit_htg: amountHtg.toFixed(8),
      })
      .select("id")
      .single();

    if (tx?.id) {
      ledgerTxId = tx.id;
      await supabase.from("ledger_entries").insert([
        {
          user_id: user.id,
          ledger_transaction_id: tx.id,
          account_id: feeAccount.id,
          entry_side: "DEBIT",
          amount_htg: amountHtg.toFixed(8),
          description: input.description,
        },
        {
          user_id: user.id,
          ledger_transaction_id: tx.id,
          account_id: paidFrom.id,
          entry_side: "CREDIT",
          amount_htg: amountHtg.toFixed(8),
          description: input.description,
        },
      ]);

      await supabase
        .from("capital_accounts")
        .update({
          current_balance: new Decimal(feeAccount.current_balance || 0)
            .plus(amountHtg)
            .toFixed(8),
        })
        .eq("id", feeAccount.id);

      await supabase
        .from("capital_accounts")
        .update({
          current_balance: new Decimal(paidFrom.current_balance || 0)
            .minus(amountHtg)
            .toFixed(8),
        })
        .eq("id", paidFrom.id);
    }
  }

  const { data: expense, error } = await supabase
    .from("expenses")
    .insert({
      user_id: user.id,
      category: input.category,
      description: input.description,
      amount_original: new Decimal(input.amount_original).toFixed(8),
      currency: input.currency.toUpperCase(),
      exchange_rate_to_htg: conv.unitRateUsed,
      amount_htg: amountHtg.toFixed(8),
      paid_from_account_id: paidFrom?.id ?? null,
      expense_date: expDate,
      ledger_transaction_id: ledgerTxId,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await supabase.from("audit_logs").insert({
    user_id: user.id,
    action: "EXPENSE_RECORDED",
    entity_type: "expenses",
    entity_id: expense.id,
    metadata: { category: input.category, amount_htg: amountHtg.toFixed(2) },
  });

  return NextResponse.json({ expense }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAuthenticatedUser("expenses-delete", 20);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabase, user } = auth;

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "ID requerido." }, { status: 400 });
  }

  const { error } = await supabase
    .from("expenses")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: true });
}
