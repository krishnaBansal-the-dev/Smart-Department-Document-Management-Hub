import { useState, useEffect, useRef } from 'react';
import { Navigate } from 'react-router-dom';
import {
  FolderKanban,
  ArrowRight,
  ScanText,
  FolderTree,
  ShieldAlert,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import { ErrorNotice } from '../components/UI';

const ROLE_CONFIG = {
  Admin: {
    email: 'admin@folio.test',
    hint: 'Scope: Full 14 categories, Review Queue, Graph & Audit Log',
  },
  Faculty: {
    email: 'faculty@folio.test',
    hint: 'Scope: Research, Patents, Grants, Circulars & Student Records (No UFM/Eval)',
  },
  Staff: {
    email: 'staff@folio.test',
    hint: 'Scope: Intake, Circulars, Budgets & Student Forms (No UFM/Eval)',
  },
  Viewer: {
    email: 'viewer@folio.test',
    hint: 'Scope: Read-only published Faculty & Department records (Non-sensitive)',
  },
  Student: {
    email: 'student@folio.test',
    hint: 'Scope: Own verified Internships, Scholarships & B.Tech Project Reports only',
  },
};

export default function Login() {
  const { user, login } = useAuth();
  const [activeRole, setActiveRole] = useState('Admin');
  const [email, setEmail] = useState(ROLE_CONFIG.Admin.email);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [pipelineActive, setPipelineActive] = useState(false);

  const stackRef = useRef(null);
  const cardRefs = useRef([]);

  useEffect(() => {
    function updateScroll3D() {
      const scrollY = window.scrollY;
      if (stackRef.current && scrollY < 400) {
        stackRef.current.style.transform = `translateY(${scrollY * 0.06}px) rotateX(${Math.min(8, scrollY * 0.02)}deg)`;
      }
      cardRefs.current.forEach((card) => {
        if (!card) return;
        const rect = card.getBoundingClientRect();
        const ratio = Math.max(-1, Math.min(1, (rect.top - window.innerHeight * 0.65) / 400));
        const rotX = Math.max(0, ratio * 12);
        const transY = Math.max(0, ratio * 24);
        card.style.transform = `perspective(900px) rotateX(${rotX}deg) translateY(${transY}px)`;
      });
      setPipelineActive(scrollY > 250);
    }

    window.addEventListener('scroll', updateScroll3D, { passive: true });
    updateScroll3D();
    return () => window.removeEventListener('scroll', updateScroll3D);
  }, []);

  if (user) return <Navigate to="/" replace />;

  function selectRole(roleName) {
    setActiveRole(roleName);
    setEmail(ROLE_CONFIG[roleName].email);
    setError('');
  }

  function handleStageMove(e) {
    if (!stackRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    stackRef.current.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 12}deg)`;
  }

  function handleStageLeave() {
    if (!stackRef.current) return;
    stackRef.current.style.transform = 'rotateY(0deg) rotateX(0deg)';
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(email, password);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stitch-login-page">
      <main id="top" className="stitch-login-main">
        <section className="stitch-hero">
          <div className="stitch-hero-left">
            <div className="stitch-hero-copy">
              <div className="stitch-brand-lockup">
                <span className="stitch-brand-icon" aria-hidden="true">
                  <FolderKanban size={28} />
                </span>
                <span className="stitch-brand-text">
                  <span className="stitch-brand-name">Folio</span>
                  <span className="stitch-brand-sub">CSE DEPT ARCHIVE</span>
                </span>
              </div>

              <div className="stitch-status-pill">
                <span className="stitch-status-dot" aria-hidden="true" />
                <span>100% OFFLINE OCR &amp; EMBEDDINGS</span>
              </div>

              <h1 className="stitch-display-heading">
                Turn messy department scans into a verifiable ledger.
              </h1>

              <p className="stitch-lead-copy">
                Drop in raw PDFs or phone photos. Folio reads them offline with tesseract.js, sorts
                them into 14 department categories, links related grants and students, and locks
                sensitive records behind server-side RBAC.
              </p>
            </div>

            <div
              id="hero-3d-stage"
              className="stitch-stage-3d"
              onMouseMove={handleStageMove}
              onMouseLeave={handleStageLeave}
            >
              <div id="hero-3d-stack" ref={stackRef} className="stitch-stack-3d">
                <div className="stitch-layer-back">
                  <div className="stitch-layer-row">
                    <span className="stitch-mono-label">AUDIT HASH CHAIN</span>
                    <span className="stitch-mono-label stitch-text-success">VERIFIED</span>
                  </div>
                  <p className="stitch-mono-sm">prev: 4b12e0 → row: 9f3a8c41d0</p>
                </div>

                <div className="stitch-layer-mid">
                  <div className="stitch-layer-row">
                    <span className="stitch-label-primary">Grant / Sanction Letter</span>
                    <span className="stitch-mono-muted">₹14,50,000</span>
                  </div>
                  <p className="stitch-card-title-sm">DST_SERB_Sanction_Order_2025.pdf</p>
                  <span className="stitch-mono-muted">14/08/2025 · Auto-linked to 2 records</span>
                </div>

                <div className="stitch-layer-front">
                  <div className="stitch-front-header">
                    <span className="stitch-card-title-sm">scan_104_patent_draft.pdf</span>
                    <span className="stitch-badge-amber">94% Patent</span>
                  </div>
                  <div className="stitch-chip-row">
                    <span className="stitch-chip">Dr. A. Deshmukh</span>
                    <span className="stitch-chip">14/08/2025</span>
                    <span className="stitch-chip stitch-chip-primary">IN-202541</span>
                  </div>
                  <p className="stitch-body-sm">
                    Move pointer to inspect 3D layers · Scroll down to trace the pipeline
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="stitch-hero-right">
            <article className="stitch-signin-card">
              <header className="stitch-signin-header">
                <h2>Sign in to Archive</h2>
                <p>Choose a role below or enter your department credentials.</p>
              </header>

              <div className="stitch-role-picker">
                <span className="stitch-field-label">Demo role</span>
                <div className="stitch-role-pills" role="group" aria-label="Demo roles">
                  {Object.keys(ROLE_CONFIG).map((roleName) => (
                    <button
                      key={roleName}
                      type="button"
                      onClick={() => selectRole(roleName)}
                      className={
                        activeRole === roleName
                          ? 'stitch-role-pill active'
                          : 'stitch-role-pill'
                      }
                    >
                      {roleName}
                    </button>
                  ))}
                </div>
              </div>

              <ErrorNotice message={error} />

              <form className="stitch-signin-form" onSubmit={submit}>
                <div className="stitch-input-group">
                  <label htmlFor="login-email" className="stitch-field-label">
                    Department Email
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="stitch-input-group">
                  <div className="stitch-password-header">
                    <label htmlFor="login-password" className="stitch-field-label">
                      Password
                    </label>
                    <button
                      type="button"
                      className="stitch-toggle-pw"
                      onClick={() => setShow(!show)}
                      aria-label={show ? 'Hide password' : 'Show password'}
                    >
                      {show ? <EyeOff size={14} /> : <Eye size={14} />}
                      <span>{show ? 'Hide' : 'Show'}</span>
                    </button>
                  </div>
                  <input
                    id="login-password"
                    type={show ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>

                <p className="stitch-scope-hint">{ROLE_CONFIG[activeRole].hint}</p>

                <button type="submit" className="primary stitch-submit-btn" disabled={busy}>
                  <span>{busy ? `Opening ${activeRole} Workspace…` : `Sign In as ${activeRole}`}</span>
                  <ArrowRight size={18} />
                </button>
              </form>
            </article>
          </div>
        </section>

        <section id="pipeline" className="stitch-pipeline-section">
          <div className="stitch-pipeline-inner">
            <div className="stitch-pipeline-header">
              <div>
                <h2>Scroll-Driven Processing Pipeline</h2>
                <p>
                  Every scan moves through three deterministic stages on your local worker—never
                  leaking sensitive files to external APIs.
                </p>
              </div>
              <span className="stitch-scroll-label">
                {pipelineActive ? 'Pipeline Active · 3 Stages' : 'Stage 1 of 3'}
              </span>
            </div>

            <div className="stitch-pipeline-grid">
              <article
                ref={(el) => (cardRefs.current[0] = el)}
                className="stitch-pipeline-card"
              >
                <header>
                  <span className="stitch-stage-tag">STAGE 01</span>
                  <ScanText size={20} className="stitch-stage-icon" />
                </header>
                <h3>Preprocess &amp; Offline OCR</h3>
                <p>
                  SHA-256 duplicate check, sharp grayscale thresholding, and local tesseract.js
                  extraction with live SSE progress.
                </p>
              </article>

              <article
                ref={(el) => (cardRefs.current[1] = el)}
                className="stitch-pipeline-card"
              >
                <header>
                  <span className="stitch-stage-tag">STAGE 02</span>
                  <FolderTree size={20} className="stitch-stage-icon" />
                </header>
                <h3>14-Category Auto-Sort</h3>
                <p>
                  Rule keywords + MiniLM-L6-v2 embeddings classify documents and extract DD/MM/YYYY
                  dates, roll numbers, and grant amounts.
                </p>
              </article>

              <article
                ref={(el) => (cardRefs.current[2] = el)}
                className="stitch-pipeline-card"
              >
                <header>
                  <span className="stitch-stage-tag stitch-stage-error">STAGE 03</span>
                  <ShieldAlert size={20} className="stitch-stage-icon stitch-stage-error" />
                </header>
                <h3>Server-Side RBAC &amp; Audit</h3>
                <p>
                  Students see only their own Internship, Scholarship, and Project files. UFM and
                  Audit Logs are blocked at the database pre-filter.
                </p>
              </article>
            </div>

            <div className="stitch-editorial-strip">
              <figure className="stitch-editorial-card">
                <div className="stitch-editorial-art stitch-art-folders" aria-hidden="true">
                  <div className="stitch-art-tab">FACULTY · 4 CATEGORIES</div>
                  <div className="stitch-art-tab">DEPARTMENT · 5 CATEGORIES</div>
                  <div className="stitch-art-tab">STUDENTS · 5 CATEGORIES</div>
                </div>
                <figcaption>
                  Physical department folders indexed into 14 structured categories
                </figcaption>
              </figure>

              <figure className="stitch-editorial-card">
                <div className="stitch-editorial-art stitch-art-ledger" aria-hidden="true">
                  <div className="stitch-ledger-line">
                    <span>DD/MM/YYYY</span>
                    <strong>14/08/2025 → 2025-08-14</strong>
                  </div>
                  <div className="stitch-ledger-line">
                    <span>ROLL NO.</span>
                    <strong>22BTCS088</strong>
                  </div>
                  <div className="stitch-ledger-line">
                    <span>SANCTION</span>
                    <strong>₹14,50,000</strong>
                  </div>
                </div>
                <figcaption>
                  High-contrast preprocessing &amp; offline tesseract.js extraction
                </figcaption>
              </figure>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
