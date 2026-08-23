import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { validateMobile } from '../lib/api';
import { startSession } from '../lib/session';
import factoryImg from '../assets/factory.png';
import logo from '../assets/vimpact-logo.png';

export default function Login() {
  const navigate = useNavigate();
  const [step, setStep] = useState('mobile'); // 'mobile' | 'pin'
  const [mobile, setMobile] = useState('');
  const [account, setAccount] = useState(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  async function handleCheckMobile(e) {
    e.preventDefault();
    setError('');
    if (mobile.length !== 10) {
      setError('Enter a 10-digit mobile number.');
      return;
    }
    setChecking(true);
    try {
      const matched = await validateMobile(mobile);
      setAccount(matched);
      setStep('pin');
    } catch (err) {
      setError(err.message);
    } finally {
      setChecking(false);
    }
  }

  function handlePinDigit(digit) {
    if (pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    if (next.length === 4) {
      startSession({ mobile, name: account.name, gate: account.gate, pin: next });
      navigate('/dashboard');
    }
  }

  return (
    <div className="screen">
      <div className="top-band top-band-hero">
        <span className="ribbon ribbon-top" />
        <div className="band-illustration">
          <img src={logo} className="brand-logo brand-logo-glow" alt="Vimpact Care Pvt. Ltd." />
        </div>
        <div className="brand">Vimpact Care</div>
        <div className="tagline">Gate entry, captured the moment it happens</div>
        <span className="ribbon ribbon-bottom" />
      </div>
      <div className="app-body">
        <div className="login-card card-overlap">
          {step === 'mobile' && (
            <form onSubmit={handleCheckMobile}>
              <p className="hint">Step 1 &middot; Enter your registered mobile number</p>
              <input
                className="field"
                inputMode="numeric"
                maxLength={10}
                placeholder="10-digit mobile no."
                value={mobile}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                autoFocus
              />
              {error && <p className="error">{error}</p>}
              <button className="btn primary big" type="submit" disabled={checking}>
                {checking ? 'Checking…' : 'Continue'}
              </button>
            </form>
          )}

          {step === 'pin' && (
            <div>
              <p className="badge good">Matched to {account.name} &middot; {account.gate}</p>
              <p className="hint">Step 2 &middot; Set your 4-digit PIN</p>
              <div className="field-pin">
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className={i < pin.length ? 'dot filled' : 'dot'} />
                ))}
              </div>
              <Keypad onDigit={handlePinDigit} onBackspace={() => setPin(pin.slice(0, -1))} />
            </div>
          )}
        </div>

        <img src={factoryImg} className="factory-img" alt="Vimpact Care factory gate, goods received" />
      </div>
    </div>
  );
}

function Keypad({ onDigit, onBackspace }) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];
  return (
    <div className="keypad">
      {keys.map((k, i) =>
        k === '' ? (
          <div key={i} />
        ) : (
          <button
            key={i}
            type="button"
            className="key"
            onClick={() => (k === '⌫' ? onBackspace() : onDigit(k))}
          >
            {k}
          </button>
        )
      )}
    </div>
  );
}
