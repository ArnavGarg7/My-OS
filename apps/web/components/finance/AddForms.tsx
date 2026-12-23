"use client";

import { useState, type ReactNode } from "react";
import { Plus } from "lucide-react";
import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@myos/ui";
import { BILLING_CYCLES, DEFAULT_CATEGORIES, type BillingCycle } from "@myos/core/finance";
import { localDateISO } from "@myos/core/today";
import { CYCLE_LABEL } from "./finance-icons";

/** A form that stays folded behind one button until it is wanted. */
function AddForm({
  label,
  ready,
  onSubmit,
  children,
}: {
  label: string;
  ready: boolean;
  onSubmit: () => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button size="sm" variant="secondary" className="self-start" onClick={() => setOpen(true)}>
        <Plus size={14} aria-hidden />
        {label}
      </Button>
    );
  }
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        onSubmit();
        setOpen(false);
      }}
    >
      {children}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={!ready}>
          Add
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

const positive = (v: string) => Number.isFinite(Number(v)) && Number(v) > 0;

export function AddBudget({
  categories,
  onAdd,
}: {
  /** The person's own categories, offered next to the built-in ones. */
  categories: string[];
  onAdd: (input: { category: string; monthlyLimit: number }) => void;
}) {
  const [category, setCategory] = useState("groceries");
  const [limit, setLimit] = useState("");
  const options = [...new Set([...DEFAULT_CATEGORIES, ...categories])].filter(
    (c) => c !== "income",
  );
  return (
    <AddForm
      label="Add a budget"
      ready={positive(limit)}
      onSubmit={() => {
        onAdd({ category, monthlyLimit: Number(limit) });
        setLimit("");
      }}
    >
      <Select value={category} onValueChange={setCategory}>
        <SelectTrigger aria-label="Budget category" className="capitalize">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((c) => (
            <SelectItem key={c} value={c} className="capitalize">
              {c}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Input
        type="number"
        min={1}
        value={limit}
        onChange={(e) => setLimit(e.target.value)}
        placeholder="Limit per month (₹)"
        aria-label="Limit per month"
      />
    </AddForm>
  );
}

export function AddSubscription({
  onAdd,
}: {
  onAdd: (input: {
    name: string;
    amount: number;
    billingCycle: BillingCycle;
    nextPayment: string;
  }) => void;
}) {
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [nextPayment, setNextPayment] = useState(localDateISO());
  return (
    <AddForm
      label="Add a subscription"
      ready={name.trim() !== "" && positive(amount) && nextPayment !== ""}
      onSubmit={() => {
        onAdd({ name: name.trim(), amount: Number(amount), billingCycle, nextPayment });
        setName("");
        setAmount("");
      }}
    >
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Name, like Spotify"
        aria-label="Subscription name"
        maxLength={120}
      />
      <div className="grid grid-cols-2 gap-2">
        <Input
          type="number"
          min={1}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Amount (₹)"
          aria-label="Subscription amount"
        />
        <Select value={billingCycle} onValueChange={(v) => setBillingCycle(v as BillingCycle)}>
          <SelectTrigger aria-label="How often">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {BILLING_CYCLES.map((c) => (
              <SelectItem key={c} value={c}>
                {CYCLE_LABEL[c]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <label className="text-body-s text-fg-muted flex flex-col gap-1">
        Next payment
        <Input
          type="date"
          value={nextPayment}
          onChange={(e) => setNextPayment(e.target.value)}
          aria-label="Next payment"
        />
      </label>
    </AddForm>
  );
}

export function AddSavingsGoal({
  onAdd,
}: {
  onAdd: (input: { title: string; targetAmount: number; deadline: string | null }) => void;
}) {
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState("");
  const [deadline, setDeadline] = useState("");
  return (
    <AddForm
      label="Add a savings goal"
      ready={title.trim() !== "" && positive(target)}
      onSubmit={() => {
        onAdd({ title: title.trim(), targetAmount: Number(target), deadline: deadline || null });
        setTitle("");
        setTarget("");
        setDeadline("");
      }}
    >
      <Input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="What are you saving for?"
        aria-label="Savings goal"
        maxLength={120}
      />
      <Input
        type="number"
        min={1}
        value={target}
        onChange={(e) => setTarget(e.target.value)}
        placeholder="How much (₹)"
        aria-label="Target amount"
      />
      <label className="text-body-s text-fg-muted flex flex-col gap-1">
        By when (optional)
        <Input
          type="date"
          value={deadline}
          onChange={(e) => setDeadline(e.target.value)}
          aria-label="Savings deadline"
        />
      </label>
    </AddForm>
  );
}
