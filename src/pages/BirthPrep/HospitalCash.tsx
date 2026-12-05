import { useEffect, useState } from "react";
import { SecureView, secureView, sendPlanCode, setPin, requestWithdrawal, cancelWithdrawal, errorText } from "services/birthprep";

const ghs = (n: number) => `GHS ${Number(n || 0).toFixed(2)}`;

/**
 * Security by Design: savings can only be spent where care is given. Cash comes out only at the saver's hospital,
 * with a one-time code (by text) and her PIN, at a bank ATM, an ATM network machine or the hospital cashier.
 */
const HospitalCash = ({ token }: { token: string }) => {
  const [v, setV] = useState<SecureView | null>(null);
  const [mode, setMode] = useState<"" | "pin" | "withdraw">("");
  const [code, setCode] = useState(""); const [sent, setSent] = useState(""); const [pin, setPinVal] = useState(""); const [pin2, setPin2] = useState(""); const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const load = () => secureView(token).then((r) => setV(r.data)).catch(() => setV(null));
  useEffect(() => { load(); }, [token]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!v || !v.status.enabled) return null;
  const reset = () => { setMode(""); setCode(""); setSent(""); setPinVal(""); setPin2(""); setAmount(""); };
  const run = async (fn: () => Promise<unknown>, ok: string) => { setBusy(true); setErr(""); setMsg(""); try { await fn(); setMsg(ok); reset(); await load(); } catch (e) { setErr(errorText(e)); } setBusy(false); };
  const getCode = async () => { setBusy(true); setErr(""); try { const r = await sendPlanCode(token); setSent(`We texted a code to ${r.data.to}.${r.data.codeSandbox ? ` (Test code: ${r.data.codeSandbox})` : ""}`); } catch (e) { setErr(errorText(e)); } setBusy(false); };
  const open = v.withdrawals.filter((w) => w.status === "issued");
  const input = "border rounded-xl p-3 w-full";
  return (
    <div className="rounded-2xl p-5 mt-6 border-2 border-faded bg-faded">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h5 className="font-semibold">Cash at your hospital</h5>
        <span className="text-xs px-3 py-1 rounded-full bg-white text-primary">Security by Design</span>
      </div>
      {v.status.emergency?.active && <div className="bg-red-50 text-secondary rounded-xl p-3 text-sm mt-3"><b>State of emergency.</b> Online services are paused to protect your money. Go to {v.facility}: you can withdraw up to {ghs(Math.min(v.balance.available, v.status.emergency.perSaverCap))} there with your PIN only, or pay cash in. No other ATM can be used until systems are back.</div>}
      {!v.status.emergency?.active && v.status.offlineMode && <div className="bg-red-50 text-secondary rounded-xl p-3 text-sm mt-3"><b>Digital payments are down.</b> Your savings are safe. Withdraw cash at {v.facility} with a code and your PIN.</div>}
      <p className="text-sm mt-2">Your savings can only be spent on care: at {v.facility} or a pharmacy on the network. No one can send them anywhere else, even with your phone or PIN.</p>
      <div className="grid grid-cols-3 gap-2 mt-4 text-center">
        <div className="bg-white rounded-xl p-3"><p className="text-xs text-light_grey_text">Available</p><b>{ghs(v.balance.available)}</b></div>
        <div className="bg-white rounded-xl p-3"><p className="text-xs text-light_grey_text">Held for a code</p><b>{ghs(v.balance.reserved)}</b></div>
        <div className="bg-white rounded-xl p-3"><p className="text-xs text-light_grey_text">Withdrawn</p><b>{ghs(v.balance.withdrawn)}</b></div>
      </div>
      <p className="text-xs text-light_grey_text mt-2">Where you can withdraw: {v.status.channels.map((c) => c.key === "hospital_cashier" ? `${v.facility} cashier` : `${c.name} (${c.label.toLowerCase()})`).join(", ")}.{v.status.deposits ? ` You can also pay cash in at ${v.facility}: give the cashier your plan number.` : ""}</p>
      {open.map((w) => (
        <div key={w.ref} className="bg-white rounded-xl p-3 mt-3 text-sm flex justify-between gap-3 flex-wrap">
          <span><b>{ghs(w.amount)}</b> ready at {w.facility} until {new Date(w.expiresAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}. Use the code we texted you and your PIN.</span>
          <button className="text-secondary font-semibold" disabled={busy} onClick={() => run(() => cancelWithdrawal(token, w.ref), "Withdrawal cancelled.")}>Cancel</button>
        </div>
      ))}
      {msg && <p className="text-sm text-primary mt-3">{msg}</p>}{err && <p className="text-sm text-secondary mt-3">{err}</p>}
      {!mode && <div className="flex gap-3 flex-wrap mt-4">
        {v.pinSet && !v.status.emergency?.active && <button className="bg-primary text-white rounded-2xl p-3 px-5" onClick={() => setMode("withdraw")}>Withdraw cash at the hospital</button>}
        <button className={v.pinSet ? "text-primary font-semibold" : "bg-primary text-white rounded-2xl p-3 px-5"} onClick={() => setMode("pin")}>{v.pinSet ? "Change my PIN" : "Set my withdrawal PIN"}</button>
      </div>}
      {mode && <div className="mt-4">
        {mode === "withdraw" && <><label className="text-sm block mb-1">How much (up to {ghs(Math.min(v.balance.available, v.status.maxPerWithdrawal))})</label><input className={input} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></>}
        {mode === "pin" && <><label className="text-sm block mb-1 mt-3">New PIN (4 to 6 digits)</label><input className={input} type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPinVal(e.target.value)} />
          <label className="text-sm block mb-1 mt-3">Type it again</label><input className={input} type="password" inputMode="numeric" maxLength={6} value={pin2} onChange={(e) => setPin2(e.target.value)} /></>}
        <div className="mt-3">{!sent ? <button className="text-primary font-semibold" disabled={busy} onClick={getCode}>Text me a confirmation code</button> : <p className="text-xs text-light_grey_text">{sent}</p>}</div>
        {sent && <><label className="text-sm block mb-1 mt-2">Confirmation code</label><input className={input} inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} /></>}
        <div className="flex gap-3 mt-4">
          <button className="bg-primary text-white rounded-2xl p-3 px-5" disabled={busy || !code} onClick={() => mode === "pin"
            ? (pin !== pin2 ? setErr("The two PINs are different.") : run(() => setPin(token, code, pin), "Your PIN is set. Keep it secret."))
            : run(() => requestWithdrawal(token, Number(amount), code), `Done. We texted you a withdrawal code for ${v.facility}.`)}>{mode === "pin" ? "Save PIN" : "Get my withdrawal code"}</button>
          <button className="text-light_grey_text" onClick={reset}>Cancel</button>
        </div>
      </div>}
    </div>
  );
};

export default HospitalCash;
