"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff, PhoneCall, PhoneOff, Volume2 } from "lucide-react";

interface VoiceParticipant {
  userId: string;
  isMuted: boolean;
  fullName: string;
  avatarUrl: string | null;
  role: string;
}

interface SignalMessage {
  id: string;
  fromUserId: string;
  type: "offer" | "answer" | "ice";
  payload: unknown;
  createdAt: string;
}

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

function RemoteAudio({ stream }: { stream: MediaStream }) {
  const ref = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (ref.current) {
      ref.current.srcObject = stream;
      ref.current.play().catch(() => {});
    }
  }, [stream]);
  return <audio ref={ref} autoPlay playsInline className="hidden" />;
}

export function GroupAudioCallBar({
  channel,
  currentUserId,
  onToast,
}: {
  channel: string;
  currentUserId: string;
  onToast: (msg: string) => void;
}) {
  const [participants, setParticipants] = useState<VoiceParticipant[]>([]);
  const [inCall, setInCall] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [joining, setJoining] = useState(false);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});

  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const processedSignalsRef = useRef<Set<string>>(new Set());
  const sinceRef = useRef<string>(new Date(Date.now() - 10_000).toISOString());
  const inCallRef = useRef(false);
  const mutedRef = useRef(false);
  const channelRef = useRef(channel);

  useEffect(() => {
    inCallRef.current = inCall;
  }, [inCall]);

  useEffect(() => {
    mutedRef.current = isMuted;
  }, [isMuted]);

  const sendSignal = useCallback(
    async (toUserId: string, type: "offer" | "answer" | "ice", payload: unknown) => {
      try {
        await fetch("/api/community/voice", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "signal",
            channel: channelRef.current,
            toUserId,
            type,
            payload,
          }),
        });
      } catch {
        // ignore transient network errors
      }
    },
    []
  );

  const closeAllPeers = useCallback(() => {
    peersRef.current.forEach((pc) => pc.close());
    peersRef.current.clear();
    setRemoteStreams({});
  }, []);

  const leaveCall = useCallback(
    async (targetChannel?: string) => {
      const ch = targetChannel || channelRef.current;
      closeAllPeers();
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      setInCall(false);
      setIsMuted(false);
      try {
        await fetch("/api/community/voice", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "leave", channel: ch }),
        });
      } catch {
        // ignore
      }
    },
    [closeAllPeers]
  );

  // Leave previous room call if user switches group chat room
  useEffect(() => {
    const prev = channelRef.current;
    if (prev !== channel && inCallRef.current) {
      leaveCall(prev);
    }
    channelRef.current = channel;
    processedSignalsRef.current.clear();
    sinceRef.current = new Date(Date.now() - 5_000).toISOString();
  }, [channel, leaveCall]);

  // Clean up mic & call on unmount
  useEffect(() => {
    return () => {
      if (inCallRef.current) {
        leaveCall(channelRef.current);
      }
    };
  }, [leaveCall]);

  const createPeerConnection = useCallback(
    (remoteUserId: string) => {
      const existing = peersRef.current.get(remoteUserId);
      if (existing && existing.connectionState !== "closed") return existing;

      const pc = new RTCPeerConnection(ICE_SERVERS);

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current!);
        });
      }

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          sendSignal(remoteUserId, "ice", e.candidate.toJSON());
        }
      };

      pc.ontrack = (e) => {
        const stream = e.streams[0];
        if (stream) {
          setRemoteStreams((prev) => ({ ...prev, [remoteUserId]: stream }));
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" || pc.connectionState === "closed") {
          peersRef.current.delete(remoteUserId);
          setRemoteStreams((prev) => {
            const next = { ...prev };
            delete next[remoteUserId];
            return next;
          });
        }
      };

      peersRef.current.set(remoteUserId, pc);
      return pc;
    },
    [sendSignal]
  );

  const handleIncomingSignal = useCallback(
    async (sig: SignalMessage) => {
      if (processedSignalsRef.current.has(sig.id)) return;
      processedSignalsRef.current.add(sig.id);

      try {
        const pc = createPeerConnection(sig.fromUserId);
        if (sig.type === "offer") {
          await pc.setRemoteDescription(
            new RTCSessionDescription(sig.payload as RTCSessionDescriptionInit)
          );
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await sendSignal(sig.fromUserId, "answer", pc.localDescription);
        } else if (sig.type === "answer") {
          if (pc.signalingState === "have-local-offer") {
            await pc.setRemoteDescription(
              new RTCSessionDescription(sig.payload as RTCSessionDescriptionInit)
            );
          }
        } else if (sig.type === "ice") {
          await pc.addIceCandidate(new RTCIceCandidate(sig.payload as RTCIceCandidateInit));
        }
      } catch {
        // ignore out-of-order ICE/SDP races
      }
    },
    [createPeerConnection, sendSignal]
  );

  // Poll room participants & WebRTC signals
  useEffect(() => {
    let active = true;

    async function syncVoice() {
      try {
        if (inCallRef.current) {
          await fetch("/api/community/voice", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "ping",
              channel: channelRef.current,
              isMuted: mutedRef.current,
            }),
          });
        }

        const res = await fetch(
          `/api/community/voice?channel=${encodeURIComponent(channelRef.current)}&since=${encodeURIComponent(sinceRef.current)}`,
          { cache: "no-store" }
        );
        if (!res.ok || !active) return;
        const data = await res.json();
        const activeList: VoiceParticipant[] = data.participants ?? [];
        setParticipants(activeList);

        if (data.serverTime) {
          // Slight 2s overlap so no signal is missed between ticks
          sinceRef.current = new Date(
            new Date(data.serverTime).getTime() - 2_000
          ).toISOString();
        }

        if (!inCallRef.current) return;

        // Process incoming WebRTC signals
        const incomingSignals: SignalMessage[] = data.signals ?? [];
        for (const sig of incomingSignals) {
          await handleIncomingSignal(sig);
        }

        // Initiate offers to other active participants deterministically (smaller userId initiates)
        const activeIds = new Set(activeList.map((p) => p.userId));
        for (const p of activeList) {
          if (p.userId === currentUserId) continue;
          if (!peersRef.current.has(p.userId) && currentUserId < p.userId) {
            const pc = createPeerConnection(p.userId);
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            await sendSignal(p.userId, "offer", pc.localDescription);
          }
        }

        // Drop peer connections for users who left
        peersRef.current.forEach((pc, uid) => {
          if (!activeIds.has(uid)) {
            pc.close();
            peersRef.current.delete(uid);
            setRemoteStreams((prev) => {
              const next = { ...prev };
              delete next[uid];
              return next;
            });
          }
        });
      } catch {
        // ignore transient polling errors
      }
    }

    syncVoice();
    const interval = setInterval(syncVoice, inCall ? 2000 : 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [channel, currentUserId, inCall, createPeerConnection, handleIncomingSignal, sendSignal]);

  async function joinCall() {
    if (joining) return;
    setJoining(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      localStreamRef.current = stream;
      sinceRef.current = new Date(Date.now() - 5_000).toISOString();

      await fetch("/api/community/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "join", channel: channelRef.current, isMuted: false }),
      });

      setInCall(true);
      setIsMuted(false);
      onToast(`Joined live audio call in #${channelRef.current}`);
    } catch {
      onToast("Microphone permission is needed to join the group audio call.");
    } finally {
      setJoining(false);
    }
  }

  function toggleMute() {
    const next = !isMuted;
    setIsMuted(next);
    localStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !next;
    });
  }

  return (
    <div className="border-b border-[#7DA0CA]/20 bg-[#021024] px-3 sm:px-4 py-2 text-white">
      {/* Hidden WebRTC Audio Elements for Remote Speakers */}
      {Object.entries(remoteStreams).map(([uid, stream]) => (
        <RemoteAudio key={uid} stream={stream} />
      ))}

      {inCall ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 overflow-x-auto no-scrollbar">
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
              <Volume2 className="h-3.5 w-3.5 animate-pulse" />
              Live Audio ({participants.length})
            </span>
            {participants.map((p) => (
              <span
                key={p.userId}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-[#C1E8FF]"
              >
                {p.avatarUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={p.avatarUrl}
                    alt={p.fullName}
                    className="h-4 w-4 rounded-full object-cover"
                  />
                ) : null}
                <span>{p.fullName.split(" ")[0]}</span>
                {p.isMuted && <MicOff className="h-3 w-3 text-rose-300" />}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleMute}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                isMuted
                  ? "bg-amber-400 text-[#021024]"
                  : "bg-white/15 text-white hover:bg-white/25"
              }`}
            >
              {isMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
              {isMuted ? "Unmute" : "Mute"}
            </button>
            <button
              type="button"
              onClick={() => leaveCall()}
              className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
            >
              <PhoneOff className="h-3.5 w-3.5" />
              Leave
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 text-xs">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                participants.length > 0 ? "bg-emerald-400 animate-pulse" : "bg-[#7DA0CA]"
              }`}
            />
            <span className="truncate text-[#C1E8FF]">
              {participants.length > 0
                ? `${participants.length} live in #${channel} audio call (${participants
                    .slice(0, 3)
                    .map((p) => p.fullName.split(" ")[0])
                    .join(", ")})`
                : `Group Audio Call available in #${channel}`}
            </span>
          </div>
          <button
            type="button"
            disabled={joining}
            onClick={joinCall}
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
              participants.length > 0
                ? "bg-emerald-500 text-white hover:bg-emerald-600"
                : "bg-[#C1E8FF] text-[#021024] hover:bg-white"
            }`}
          >
            <PhoneCall className="h-3.5 w-3.5" />
            {joining
              ? "Connecting..."
              : participants.length > 0
                ? "Join Call"
                : "Start Audio Call"}
          </button>
        </div>
      )}
    </div>
  );
}
