import { useState } from "react";

import { useLocation, useNavigate } from "react-router-dom";

import factoryImg from "../assets/factory.jpg";
import logo from "../assets/vimpact-logo.png";
import { BackspaceIcon } from "../components/Icons";
import {
  setPin as apiSetPin,
  verifyPin as apiVerifyPin,
  validateMobile,
} from "../lib/api";
import { startSession } from "../lib/session";
import { resetAuthBlock, runSync } from "../lib/sync";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [step, setStep] = useState("mobile"); // 'mobile' | 'pin'
  const [mobile, setMobile] = useState("");
  const [account, setAccount] = useState(null); // { guardId, name, gateName, hasPin }
  const [pin, setPin] = useState("");
  const [error, setError] = useState(location.state?.notice || "");
  const [checking, setChecking] = useState(false);
  const [submittingPin, setSubmittingPin] = useState(false);

  async function handleCheckMobile(e) {
    e.preventDefault();
    setError("");
    if (mobile.length !== 10) {
      setError("Enter a 10-digit mobile number.");
      return;
    }
    setChecking(true);
    try {
      const matched = await validateMobile(mobile);
      setAccount(matched);
      setStep("pin");
    } catch (err) {
      setError(err.message);
    } finally {
      setChecking(false);
    }
  }

  async function handlePinDigit(digit) {
    if (pin.length >= 4 || submittingPin) return;
    const next = pin + digit;
    setPin(next);
    if (next.length === 4) {
      setSubmittingPin(true);
      setError("");
      try {
        const call = account.hasPin ? apiVerifyPin : apiSetPin;
        const result = await call(mobile, next);
        startSession({
          token: result.token,
          guardId: result.guardId,
          mobile,
          name: result.name,
          gate: result.gateName,
        });
        resetAuthBlock();
        runSync();
        navigate("/dashboard");
      } catch (err) {
        setError(err.message);
        setPin("");
      } finally {
        setSubmittingPin(false);
      }
    }
  }

  return (
    <div className="screen">
      <div className="top-band top-band-hero">
        <span className="ribbon ribbon-top" />
        <div className="band-illustration">
          <img
            src={logo}
            className="brand-logo brand-logo-glow"
            alt="Vimpact Care Pvt. Ltd."
          />
        </div>
        <div className="tagline tagline-oneline">
          Captured at the gate, every time
        </div>
        <span className="ribbon ribbon-bottom" />
      </div>
      <div className="app-body">
        <div className="login-card card-overlap">
          {step === "mobile" && (
            <form onSubmit={handleCheckMobile} className="login-form">
              <p className="hint">
                Step 1 &middot; Enter your registered mobile number
              </p>
              <input
                className="field"
                inputMode="numeric"
                maxLength={10}
                placeholder="10-digit mobile no."
                value={mobile}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
                autoFocus
              />
              {error && <p className="error">{error}</p>}
              <button
                className="btn primary btn-center"
                type="submit"
                disabled={checking}
              >
                {checking ? "Checking…" : "Continue"}
              </button>
            </form>
          )}

          {step === "pin" && (
            <div>
              <p className="badge good">
                Matched to {account.name} &middot; {account.gateName}
              </p>
              <p className="hint">
                Step 2 &middot;{" "}
                {account.hasPin ?
                  "Enter your 4-digit PIN"
                : "Set your 4-digit PIN"}
              </p>
              <div className="field-pin">
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className={i < pin.length ? "dot filled" : "dot"}
                  />
                ))}
              </div>
              {error && <p className="error">{error}</p>}
              <Keypad
                disabled={submittingPin}
                onDigit={handlePinDigit}
                onBackspace={() => setPin(pin.slice(0, -1))}
              />
            </div>
          )}
        </div>

        <img
          src={factoryImg}
          className="factory-img"
          alt="Vimpact Care factory gate, goods received"
        />
      </div>
    </div>
  );
}

function Keypad({ onDigit, onBackspace, disabled }) {
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "back"];
  return (
    <div className="keypad">
      {keys.map((k, i) =>
        k === "" ?
          <div key={i} />
        : <button
            key={i}
            type="button"
            className="key"
            disabled={disabled}
            aria-label={k === "back" ? "Delete" : undefined}
            onClick={() => (k === "back" ? onBackspace() : onDigit(k))}
          >
            {k === "back" ?
              <BackspaceIcon size={20} />
            : k}
          </button>,
      )}
    </div>
  );
}
