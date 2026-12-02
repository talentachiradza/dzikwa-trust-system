import React, { useEffect, useState } from "react";
import { Clock, LogIn, LogOut, Loader2, CheckCircle2, AlertTriangle, MapPin, X } from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbaseClient";
import { useAuth } from "@/contexts/AuthContext";
import {
  dayKey,
  formatTime,
  formatHours,
} from "@/lib/timeAttendance";

// Fetch the single attendance_settings row (seeded by migration).
export const fetchSettings = async () => {
  try {
    const rows = await pb.collection("attendance_settings").getFullList();
    return rows[0] || { standard_start_time: "08:00", annual_leave_allocation: 21 };
  } catch (e) {
    return { standard_start_time: "08:00", annual_leave_allocation: 21 };
  }
};

// Request the device's GPS location at the exact moment of clock-in/out.
// Resolves to { latitude, longitude, accuracy } or rejects with a friendly,
// user-facing message. Location is ONLY captured here — never in the
// background. (Field-exempt staff still call this; the server ignores their
// coords, but we keep the flow uniform so the permission prompt is expected.)
export const getDeviceLocation = () =>
  new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("Location services are not available on this device. Contact your administrator."));
      return;
    }
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error("Location request timed out. Please try again and allow location access."));
    }, 15000);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy ?? null,
        });
      },
      (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const msg =
          err.code === err.PERMISSION_DENIED
            ? "Location access is required to clock in or out. Please allow location access in your browser settings and try again. Contact your administrator if this is incorrect."
            : err.code === err.POSITION_UNAVAILABLE
              ? "Your location could not be determined. Please check your device's GPS/location settings and try again."
              : err.code === err.TIMEOUT
                ? "Location request timed out. Please try again."
                : "Could not get your location. Please try again.";
        reject(new Error(msg));
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  });

// Pull a friendly message out of a PocketBase ClientResponseError.
export const friendlyPbError = (err, fallback) => {
  const msg = err?.response?.message || err?.message || "";
  if (msg && !/Failed to (create|update) record/i.test(msg) && !/Something went wrong/i.test(msg)) {
    return msg;
  }
  return fallback;
};

const ClockWidget = () => {
  const { user } = useAuth();
  const [today, setToday] = useState(null); // today's attendance_clock row
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(new Date());
  const [noticeOpen, setNoticeOpen] = useState(() => {
    try { return localStorage.getItem("dt_location_notice") !== "ack"; } catch (_) { return true; }
  });

  const dismissNotice = () => {
    try { localStorage.setItem("dt_location_notice", "ack"); } catch (_) {}
    setNoticeOpen(false);
  };

  // The `date` field is stored as a full datetime string ("YYYY-MM-DD 00:00:00.000Z").
  // A date-only equality filter (`date = "2026-09-12"`) does NOT match that stored
  // value, so we fetch the user's most recent records and pick today's by comparing
  // the YYYY-MM-DD prefix in JS — robust regardless of how the server stores dates.
  const load = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const todayKey = dayKey();
      const [settingsRow, page] = await Promise.all([
        fetchSettings(),
        pb.collection("attendance_clock").getList(1, 31, {
          filter: pb.filter("staff = {:id}", { id: user.id }),
          sort: "-date",
        }),
      ]);
      const todayRec =
        (page.items || []).find((r) => String(r.date || "").slice(0, 10) === todayKey) || null;
      setSettings(settingsRow);
      setToday(todayRec);
    } catch (e) {
      // keep any previously known state; widget degrades gracefully
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const t = setInterval(() => setNow(new Date()), 1000 * 30);
    return () => clearInterval(t);
  }, [user?.id]);

  const clockedIn = !!today && !today.clock_out;
  const clockedOut = !!today && !!today.clock_out;

  const handleClockIn = async () => {
    setBusy(true);
    let coords;
    try {
      coords = await getDeviceLocation();
    } catch (locErr) {
      toast.error(locErr.message);
      setBusy(false);
      return;
    }
    try {
      // The SERVER generates the clock_in timestamp, the is_late flag, the
      // status, and the location_status/matched_location — we only send who,
      // which day, and the device GPS coords. Any client timestamp is ignored
      // server-side (attendance-enforcement hook), and the coords are verified
      // against the staff member's approved locations.
      const rec = await pb.collection("attendance_clock").create({
        staff: user.id,
        date: dayKey(),
        location_lat: coords.latitude,
        location_lng: coords.longitude,
        location_accuracy: coords.accuracy,
        created_by: user.id,
      });
      setToday(rec);
      toast.success(rec.is_late ? "Clocked in — flagged as late." : "Clocked in. Have a good day!");
    } catch (err) {
      if (err?.status === 400) {
        toast.error(friendlyPbError(err, "You have already clocked in today."));
      } else {
        toast.error("Could not clock in. Try again.");
      }
      // Re-fetch the real server state on any rejection so the widget never
      // stays on a stale assumption (e.g. showing "Clock In" when already clocked in).
      load();
    } finally {
      setBusy(false);
    }
  };

  const handleClockOut = async () => {
    if (!today) return;
    setBusy(true);
    let coords;
    try {
      coords = await getDeviceLocation();
    } catch (locErr) {
      toast.error(locErr.message);
      setBusy(false);
      return;
    }
    try {
      // Send a clock_out signal + device GPS coords; the SERVER stamps the
      // real clock_out time, recomputes hours_worked, and re-verifies the
      // location (attendance-enforcement hook). The clock_out value we send
      // is overwritten server-side and never trusted.
      const rec = await pb.collection("attendance_clock").update(today.id, {
        clock_out: new Date().toISOString(),
        location_lat: coords.latitude,
        location_lng: coords.longitude,
        location_accuracy: coords.accuracy,
        updated_by: user.id,
      });
      setToday(rec);
      toast.success(`Clocked out. ${formatHours(rec.hours_worked)} worked today.`);
    } catch (err) {
      if (err?.status === 400) {
        toast.error(friendlyPbError(err, "Could not clock out. Try again."));
      } else {
        toast.error("Could not clock out. Try again.");
      }
      // Re-fetch real state — the record may already be clocked out server-side.
      load();
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="mb-8 rounded-md border border-border bg-card p-5">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span className="text-sm">Loading time clock…</span>
        </div>
      </div>
    );
  }

  const statusBadge = clockedOut ? (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
      <CheckCircle2 className="h-3.5 w-3.5" /> Day complete
    </span>
  ) : clockedIn ? (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
      <Clock className="h-3.5 w-3.5 animate-pulse" /> Clocked in
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
      Not clocked in
    </span>
  );

  return (
    <>
      {noticeOpen && (
        <div className="mb-4 flex items-start gap-3 rounded-md border border-accent/25 bg-accent/5 p-4 text-sm text-foreground">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <div className="flex-1">
            <p className="font-semibold">Location is requested when you clock in or out</p>
            <p className="mt-1 text-muted-foreground">
              To verify you are at an approved work location, this system asks your device for its GPS
              position only at the moment you press Clock In or Clock Out. Your location is never
              tracked in the background or at any other time. Field-exempt staff (e.g. RefoSec) are
              not geofenced. Contact your administrator if you believe this is incorrect.
            </p>
          </div>
          <button type="button" onClick={dismissNotice} className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground" aria-label="Dismiss notice">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      <div className="mb-8 overflow-hidden rounded-md border border-border bg-card">
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Clock className="h-6 w-6" strokeWidth={1.8} />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              Daily time clock
            </p>
            <p className="mt-0.5 text-lg font-extrabold tracking-tight text-foreground">
              {now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {statusBadge}
              {today?.is_late && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5" /> Late arrival
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col items-start gap-3 sm:items-end">
          <div className="text-sm text-muted-foreground">
            {clockedOut ? (
              <>
                <span className="font-semibold text-foreground">{formatHours(today.hours_worked)}</span> today
                <span className="mx-2">·</span>
                in {formatTime(today.clock_in)}, out {formatTime(today.clock_out)}
              </>
            ) : clockedIn ? (
              <>
                Clocked in at <span className="font-semibold text-foreground">{formatTime(today.clock_in)}</span>
                <span className="mx-2">·</span> standard start {settings?.standard_start_time || "08:00"}
              </>
            ) : (
              <>Standard start time: <span className="font-semibold text-foreground">{settings?.standard_start_time || "08:00"}</span></>
            )}
          </div>
          <div className="flex gap-2">
            {!clockedIn && !clockedOut && (
              <button
                type="button"
                onClick={handleClockIn}
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
                Clock In
              </button>
            )}
            {clockedIn && (
              <button
                type="button"
                onClick={handleClockOut}
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-md border border-primary bg-card px-5 py-2.5 text-sm font-bold text-primary transition-colors hover:bg-primary/5 disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
                Clock Out
              </button>
            )}
            {clockedOut && (
              <span className="text-xs text-muted-foreground">You are done for today.</span>
            )}
          </div>
        </div>
      </div>
      </div>
    </>
  );
};

export default ClockWidget;
