"use client";

import { Laptop2, Loader2, Smartphone, Speaker } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type { SpotifyDevice } from "@/lib/spotify";

type Response = { devices: SpotifyDevice[] } | { message: string };

function deviceIcon(type: string) {
  if (type === "Computer") return Laptop2;
  if (type === "Smartphone") return Smartphone;
  if (type === "Speaker") return Speaker;
  return Speaker;
}

type Props = {
  onChange?: () => void;
};

export function DeviceSwitcher({ onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [devices, setDevices] = useState<SpotifyDevice[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/spotify/devices");
      const body = (await res.json()) as Response;
      if ("devices" in body) {
        setDevices(body.devices);
      } else {
        setError(body.message);
      }
    } catch {
      setError("Couldn't load devices.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch when dropdown opens
    void load();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onClick(event: MouseEvent) {
      const target = event.target as Node;
      if (popoverRef.current?.contains(target) || buttonRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  async function transfer(deviceId: string) {
    setPendingId(deviceId);
    try {
      await fetch("/api/spotify/devices/transfer", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId }),
      });
      setOpen(false);
      onChange?.();
    } catch {
      setError("Couldn't switch device.");
    } finally {
      setPendingId(null);
    }
  }

  const active = devices.find((d) => d.is_active);

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label="Switch device"
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10"
        onClick={() => setOpen((prev) => !prev)}
      >
        {active ? (
          <>
            {(() => {
              const Icon = deviceIcon(active.type);
              return <Icon className="h-3.5 w-3.5" />;
            })()}
            <span className="hidden sm:inline">{active.name}</span>
          </>
        ) : (
          <>
            <Speaker className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Devices</span>
          </>
        )}
      </button>

      {open && (
        <div
          ref={popoverRef}
          className="absolute right-0 z-30 mt-2 w-72 rounded-2xl border border-white/10 bg-zinc-950/95 p-3 shadow-2xl shadow-black/40 backdrop-blur"
        >
          <p className="px-2 pb-2 text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">
            Connect to a device
          </p>
          {loading ? (
            <p className="px-2 py-4 text-sm text-zinc-500">
              <Loader2 className="mr-2 inline h-3.5 w-3.5 animate-spin" />
              Loading...
            </p>
          ) : error ? (
            <p className="px-2 py-4 text-sm text-zinc-500">{error}</p>
          ) : devices.length === 0 ? (
            <p className="px-2 py-4 text-sm text-zinc-500">
              No online devices. Open Spotify on one first.
            </p>
          ) : (
            <ul className="space-y-1">
              {devices.map((device) => {
                const Icon = deviceIcon(device.type);
                return (
                  <li key={device.id}>
                    <button
                      type="button"
                      onClick={() => void transfer(device.id)}
                      disabled={device.is_active || pendingId === device.id}
                      className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors ${
                        device.is_active
                          ? "bg-emerald-400/10 text-emerald-100"
                          : "text-zinc-200 hover:bg-white/5"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{device.name}</p>
                        <p className="truncate text-xs text-zinc-500">{device.type}</p>
                      </div>
                      {device.is_active ? (
                        <span className="text-[10px] uppercase tracking-wider text-emerald-300">
                          active
                        </span>
                      ) : pendingId === device.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-400" />
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}