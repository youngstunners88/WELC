"use client";

import { useState } from "react";
import { Megaphone, Send, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { CreateClassDialog } from "@/components/classes/CreateClassDialog";
import { NewDmComposer } from "@/components/messages/NewDmComposer";
import { BroadcastComposer } from "@/components/messages/BroadcastComposer";
import {
  ReminderComposer,
  type SessionOption,
} from "@/components/reminders/ReminderComposer";
import type { Dictionary } from "@/lib/i18n";
import type { Profile } from "@/types/database";

interface MemberOption {
  id: string;
  name: string;
  role: "teacher" | "student";
}

/**
 * The owner's most common "do something" jobs, each one click from Today.
 * Every button opens the same composer the dedicated page uses, so there is
 * one implementation per job and the server actions (and their DB-side
 * checks) are unchanged.
 */
export function QuickActions({
  dict,
  teachers,
  members,
  sessions,
  messagingConfigured,
}: {
  dict: Dictionary;
  teachers: Pick<Profile, "id" | "full_name">[];
  members: MemberOption[];
  sessions: SessionOption[];
  messagingConfigured: boolean;
}) {
  const [dmOpen, setDmOpen] = useState(false);
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [reminderOpen, setReminderOpen] = useState(false);
  const t = dict.today;

  return (
    <div className="flex flex-wrap gap-2" data-testid="quick-actions">
      <CreateClassDialog teachers={teachers} dict={dict} />

      {messagingConfigured && (
        <>
          <Dialog open={dmOpen} onOpenChange={setDmOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="gap-2">
                <Send className="h-4 w-4" />
                {t.message}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t.message}</DialogTitle>
              </DialogHeader>
              <NewDmComposer
                members={members}
                dict={dict}
                defaultOpen
                onClose={() => setDmOpen(false)}
              />
            </DialogContent>
          </Dialog>

          <Dialog open={broadcastOpen} onOpenChange={setBroadcastOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="gap-2">
                <Megaphone className="h-4 w-4" />
                {t.announce}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t.announce}</DialogTitle>
              </DialogHeader>
              <BroadcastComposer
                dict={dict}
                onDone={() => setBroadcastOpen(false)}
              />
            </DialogContent>
          </Dialog>
        </>
      )}

      <Dialog open={reminderOpen} onOpenChange={setReminderOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" className="gap-2">
            <Bell className="h-4 w-4" />
            {t.remind}
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.remind}</DialogTitle>
          </DialogHeader>
          <ReminderComposer
            sessions={sessions}
            dict={dict}
            onDone={() => setReminderOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
