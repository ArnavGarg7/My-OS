"use client";

import { useState } from "react";
import {
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Field,
  Input,
  Text,
} from "@myos/ui";
import { useIdentity } from "@/lib/identity";
import { trpc } from "@/lib/trpc/client";

const WORD = "DELETE";

/** "Delete my account": one card, one typed word, and everything is gone. */
export function DeleteAccountCard() {
  const { signOut } = useIdentity();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const remove = trpc.me.deleteAccount.useMutation({ onSuccess: () => void signOut() });
  const busy = remove.isPending || remove.isSuccess;

  return (
    <Card padding="lg" className="flex flex-col gap-3">
      <CardHeader className="p-0">
        <CardTitle>Delete my account</CardTitle>
        <CardDescription>
          Removes your account and everything you&rsquo;ve saved. It can&rsquo;t be undone.
        </CardDescription>
      </CardHeader>
      <Button
        variant="danger"
        size="sm"
        className="self-start"
        onClick={() => {
          setTyped("");
          setOpen(true);
        }}
      >
        Delete my account
      </Button>

      <Dialog open={open} onOpenChange={(next) => (busy ? undefined : setOpen(next))}>
        <DialogContent>
          <DialogTitle>Delete your account?</DialogTitle>
          <DialogDescription>
            Your tasks, habits, journal, money, health and everything else will be deleted right
            away. Nobody can bring them back.
          </DialogDescription>
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (typed === WORD) remove.mutate({ confirm: WORD });
            }}
          >
            <Field label={`Type ${WORD} to confirm`}>
              <Input
                value={typed}
                onChange={(e) => setTyped(e.target.value.toUpperCase())}
                autoComplete="off"
                autoCapitalize="characters"
              />
            </Field>
            {remove.error ? (
              <Text variant="body-s" tone="danger" className="block">
                {remove.error.message}
              </Text>
            ) : null}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={() => setOpen(false)}
              >
                Keep it
              </Button>
              <Button
                type="submit"
                variant="danger"
                loading={busy}
                disabled={typed !== WORD || busy}
              >
                Delete everything
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
