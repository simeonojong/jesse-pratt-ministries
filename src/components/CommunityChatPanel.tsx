"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Send, Trash2, Plus, AtSign, Users, X } from "lucide-react";
import { GroupAudioCallBar } from "./GroupAudioCallBar";

interface Room {
  id: string;
  slug: string;
  name: string;
  description: string | null;
}

interface Member {
  id: string;
  fullName: string;
  role: string;
}

interface ChatMessage {
  id: string;
  channel: string;
  body: string;
  createdAt: string;
  userId: string;
  authorName: string;
  authorRole: string;
}

function renderWithMentions(text: string, isMe: boolean) {
  const parts = text.split(/(@[A-Za-z0-9_.-]+)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("@") && part.length > 1) {
      return (
        <span
          key={idx}
          className={`inline-block rounded px-1.5 py-0.5 font-semibold ${
            isMe ? "bg-[#C1E8FF] text-[#021024]" : "bg-[#C1E8FF]/70 text-[#052659]"
          }`}
        >
          {part}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function CommunityChatPanel({
  currentUser,
  onToast,
}: {
  currentUser: { id: string; fullName: string; role: string };
  onToast: (msg: string) => void;
}) {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<Member[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [activeRoom, setActiveRoom] = useState("general");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  // Create group chat modal
  const [showNewRoom, setShowNewRoom] = useState(false);
  const [newRoomName, setNewRoomName] = useState("");
  const [newRoomDesc, setNewRoomDesc] = useState("");
  const [creatingRoom, setCreatingRoom] = useState(false);

  // @mention picker
  const [showMentions, setShowMentions] = useState(false);
  const [mentionFilter, setMentionFilter] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadRooms = useCallback(async () => {
    const res = await fetch("/api/community/rooms");
    if (res.ok) {
      const json = await res.json();
      setRooms(json.rooms ?? []);
      setOnlineUsers(json.onlineUsers ?? []);
      setMembers(json.members ?? []);
    }
  }, []);

  const loadMessages = useCallback(async (slug: string) => {
    const res = await fetch(`/api/community/chat?channel=${slug}`);
    if (res.ok) {
      const json = await res.json();
      setMessages(json.messages ?? []);
      if (json.onlineUsers) setOnlineUsers(json.onlineUsers);
    }
  }, []);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  useEffect(() => {
    loadMessages(activeRoom);
    const id = setInterval(() => loadMessages(activeRoom), 4000);
    return () => clearInterval(id);
  }, [activeRoom, loadMessages]);

  function handleInputChange(val: string) {
    setInput(val);
    const match = val.match(/@([A-Za-z0-9_.-]*)$/);
    if (match) {
      setShowMentions(true);
      setMentionFilter(match[1].toLowerCase());
    } else {
      setShowMentions(false);
      setMentionFilter("");
    }
  }

  function insertMention(member: Member) {
    const handle = member.fullName.replace(/\s+/g, "");
    const next = input.match(/@([A-Za-z0-9_.-]*)$/)
      ? input.replace(/@([A-Za-z0-9_.-]*)$/, `@${handle} `)
      : `${input}${input.endsWith(" ") || !input ? "" : " "}@${handle} `;
    setInput(next);
    setShowMentions(false);
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    setSending(true);
    try {
      const res = await fetch("/api/community/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: activeRoom, body: input }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not send message");
      setMessages((prev) => [...prev, json.message]);
      setInput("");
      setShowMentions(false);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 60);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to send");
    } finally {
      setSending(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/community/chat?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setMessages((prev) => prev.filter((m) => m.id !== id));
      onToast("Message deleted");
    }
  }

  async function handleCreateRoom(e: React.FormEvent) {
    e.preventDefault();
    setCreatingRoom(true);
    try {
      const res = await fetch("/api/community/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newRoomName, description: newRoomDesc }),
      });
      const json = await res.json();
      if (!res.ok) return onToast(json.error || "Could not create group");
      setRooms((prev) => [...prev, json.room]);
      setActiveRoom(json.room.slug);
      setNewRoomName("");
      setNewRoomDesc("");
      setShowNewRoom(false);
      onToast(`Created group chat "#${json.room.name}"!`);
    } finally {
      setCreatingRoom(false);
    }
  }

  const onlineIds = new Set(onlineUsers.map((u) => u.id));
  const filteredMembers = members.filter((m) =>
    m.fullName.toLowerCase().includes(mentionFilter)
  );

  return (
    <div className="rounded-[24px] border border-[#7DA0CA]/25 bg-white shadow-sm overflow-hidden flex flex-col h-[calc(100dvh-225px)] min-h-[380px] sm:h-[72vh] sm:min-h-[500px]">
      {/* Live Presence & Group Chat Bar */}
      <div className="border-b border-[#7DA0CA]/20 px-3 sm:px-4 py-2.5 sm:py-3 space-y-2 bg-[#F2F5F9]/80">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-1.5 min-w-0">
            {rooms.map((room) => (
              <button
                key={room.slug}
                type="button"
                onClick={() => setActiveRoom(room.slug)}
                className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${
                  activeRoom === room.slug
                    ? "bg-[#052659] text-white"
                    : "bg-white text-[#5483B3] hover:text-[#021024]"
                }`}
              >
                # {room.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowNewRoom(true)}
              className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-full border border-dashed border-[#5483B3] bg-white px-3 py-1.5 text-xs font-semibold text-[#052659] hover:bg-[#C1E8FF]/40"
            >
              <Plus className="h-3.5 w-3.5" /> New
            </button>
          </div>

          {/* Live Online Counter */}
          <div className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-white border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            {onlineUsers.length} Live
          </div>
        </div>

        {/* Online Members Strip */}
        {onlineUsers.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto text-[11px] text-[#5483B3] pb-0.5">
            <Users className="h-3.5 w-3.5 shrink-0 text-[#052659]" />
            <span className="shrink-0 font-semibold text-[#021024]">Online:</span>
            {onlineUsers.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => insertMention(u)}
                title="Click to @mention"
                className="shrink-0 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#021024] border border-[#7DA0CA]/20 hover:border-[#052659]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {u.fullName.split(" ")[0]}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Group Audio Call Bar */}
      <GroupAudioCallBar
        channel={activeRoom}
        currentUserId={currentUser.id}
        onToast={onToast}
      />

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-[#F2F5F9]/40">
        {messages.map((m) => {
          const isMe = m.userId === currentUser.id;
          const isAdmin = m.authorRole === "super_admin" || m.authorRole === "event_admin";
          const isOnline = onlineIds.has(m.userId);
          const canDelete =
            isMe || currentUser.role === "super_admin" || currentUser.role === "event_admin";

          return (
            <div key={m.id} className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
              <div className="flex items-center gap-1.5 mb-1 px-1">
                {isOnline && (
                  <span
                    className="h-2 w-2 rounded-full bg-emerald-500"
                    title="Online now"
                  />
                )}
                <span className="text-[11px] font-bold text-[#021024]">{m.authorName}</span>
                {isAdmin && (
                  <span className="rounded-full bg-[#052659] px-2 py-0.5 text-[9px] font-bold uppercase text-[#C1E8FF]">
                    Admin
                  </span>
                )}
                <span className="text-[10px] text-[#7DA0CA]">
                  {new Date(m.createdAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <div
                className={`max-w-[85%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  isMe
                    ? "bg-[#052659] text-white rounded-br-sm"
                    : "bg-white border border-[#7DA0CA]/20 text-[#021024] rounded-bl-sm shadow-2xs"
                }`}
              >
                {renderWithMentions(m.body, isMe)}
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => handleDelete(m.id)}
                    title="Delete message"
                    className="ml-2 inline-flex align-middle opacity-50 hover:opacity-100"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {messages.length === 0 && (
          <div className="py-12 text-center text-xs text-[#7DA0CA]">
            Start the conversation in #{activeRoom}! Type @ to mention someone.
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* @Mention Popover */}
      {showMentions && filteredMembers.length > 0 && (
        <div className="border-t border-[#7DA0CA]/20 bg-white px-3 py-2 flex items-center gap-1.5 overflow-x-auto">
          <span className="text-[10px] font-bold uppercase text-[#5483B3] shrink-0 mr-1">
            Mention:
          </span>
          {filteredMembers.slice(0, 8).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => insertMention(m)}
              className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#C1E8FF]/60 px-3 py-1 text-xs font-semibold text-[#052659] hover:bg-[#052659] hover:text-white"
            >
              {onlineIds.has(m.id) && (
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              )}
              @{m.fullName.replace(/\s+/g, "")}
            </button>
          ))}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSend}
        className="border-t border-[#7DA0CA]/20 p-3 bg-white flex items-center gap-2"
      >
        <button
          type="button"
          onClick={() => setShowMentions((s) => !s)}
          title="Mention a member"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F2F5F9] text-[#052659] hover:bg-[#C1E8FF]"
        >
          <AtSign className="h-4 w-4" />
        </button>
        <input
          value={input}
          onChange={(e) => handleInputChange(e.target.value)}
          placeholder={`Message #${activeRoom} (type @ to mention)...`}
          className="flex-1 rounded-full bg-[#F2F5F9] px-4 py-2.5 text-sm text-[#021024] focus:outline-none focus:ring-2 focus:ring-[#052659]/20"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#052659] text-white hover:bg-[#021024] disabled:opacity-40"
          aria-label="Send message"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      {/* Create New Group Chat Modal */}
      {showNewRoom && (
        <div
          onClick={() => setShowNewRoom(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#021024]/70 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleCreateRoom}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#021024]">
                Create a Group Chat
              </h3>
              <button
                type="button"
                onClick={() => setShowNewRoom(false)}
                className="p-1.5 rounded-full bg-[#F2F5F9] text-[#021024]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              required
              value={newRoomName}
              onChange={(e) => setNewRoomName(e.target.value)}
              placeholder="Group name (e.g., Sinkor Worship Team)"
              className="w-full rounded-xl border border-[#7DA0CA]/30 bg-[#F2F5F9] px-4 py-2.5 text-sm text-[#021024]"
            />
            <input
              value={newRoomDesc}
              onChange={(e) => setNewRoomDesc(e.target.value)}
              placeholder="Short description (optional)"
              className="w-full rounded-xl border border-[#7DA0CA]/30 bg-[#F2F5F9] px-4 py-2.5 text-sm text-[#021024]"
            />
            <button
              type="submit"
              disabled={creatingRoom}
              className="w-full rounded-full bg-[#052659] py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#021024]"
            >
              {creatingRoom ? "Creating..." : "Create Group Chat"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
