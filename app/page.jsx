'use client'

import { useState, useRef, useCallback, useEffect } from 'react'

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'https://cedar-gauze-runny.ngrok-free.dev'

const STAGES = [
  { key: 'extracting_frames',  label: 'Frame Extraction',   desc: 'Sampling video frames',        icon: '⬡' },
  { key: 'analyzing_frames',   label: 'Vision Analysis',    desc: 'AI reads every frame',          icon: '◎' },
  { key: 'generating_script',  label: 'Script Generation',  desc: 'Writing narration script',      icon: '≋' },
  { key: 'generating_voice',   label: 'Voice Synthesis',    desc: 'Kokoro TTS speaking',           icon: '◈' },
  { key: 'rendering_video',    label: 'Final Render',       desc: 'ffmpeg merging audio+video',    icon: '▶' },
  { key: 'done',               label: 'Complete',           desc: 'Your video is ready',           icon: '✦' },
]

function getStageIndex(status) {
  return STAGES.findIndex(s => s.key === status)
}

function Particle({ style }) {
  return <div className="particle" style={style} />
}

export default function Home() {
  const [file, setFile]           = useState(null)
  const [context, setContext]     = useState('')
  const [jobId, setJobId]         = useState(null)
  const [jobData, setJobData]     = useState(null)
  const [dragging, setDragging]   = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError]         = useState('')
  const [particles, setParticles] = useState([])
  const [mounted, setMounted]     = useState(false)
  const fileInput = useRef(null)
  const pollRef   = useRef(null)

  useEffect(() => {
    setMounted(true)
    const pts = Array.from({ length: 18 }, (_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      top:  `${Math.random() * 100}%`,
      size: `${Math.random() * 3 + 1}px`,
      delay: `${Math.random() * 6}s`,
      duration: `${Math.random() * 8 + 6}s`,
      opacity: Math.random() * 0.4 + 0.1,
    }))
    setParticles(pts)
  }, [])

  const onDrop = useCallback((e) => {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files[0]
    if (f && f.type.startsWith('video/')) { setFile(f); setError('') }
    else setError('Please drop a video file (.mp4, .mov, .mkv, .webm)')
  }, [])

  const onDragOver  = (e) => { e.preventDefault(); setDragging(true) }
  const onDragLeave = () => setDragging(false)

  const handleUpload = async () => {
    if (!file) return
    setError(''); setUploading(true)
    try {
      const form = new FormData()
      form.append('file', file)
      if (context) form.append('context', context)
      const res  = await fetch(`${API_BASE}/api/video/upload`, {
        method: 'POST', body: form,
        headers: { 'ngrok-skip-browser-warning': '1' }
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || 'Upload failed')
      setJobId(data.job_id)
      setJobData({ status: 'pending', progress: 0, message: 'Starting...' })
      startPolling(data.job_id)
    } catch (e) {
      setError(e.message)
    } finally {
      setUploading(false)
    }
  }

  const startPolling = (id) => {
    pollRef.current = setInterval(async () => {
      try {
        const res  = await fetch(`${API_BASE}/api/video/status/${id}`, {
          headers: { 'ngrok-skip-browser-warning': '1' }
        })
        const data = await res.json()
        setJobData(data)
        if (data.status === 'done' || data.status === 'failed') {
          clearInterval(pollRef.current)
        }
      } catch (_) {}
    }, 1500)
  }

  const handleDownload = () => {
    const url = `${API_BASE}/api/render/download/${jobId}`
    fetch(url, { headers: { 'ngrok-skip-browser-warning': '1' } })
      .then(r => r.blob())
      .then(blob => {
        const burl = URL.createObjectURL(blob)
        const a    = document.createElement('a')
        a.href     = burl
        a.download = 'narrated_demo.mp4'
        a.click()
        URL.revokeObjectURL(burl)
      })
      .catch(e => setError('Download failed: ' + e.message))
  }

  const handleReset = () => {
    clearInterval(pollRef.current)
    setFile(null); setContext(''); setJobId(null)
    setJobData(null); setError(''); setUploading(false)
  }

  const stageIdx    = jobData ? getStageIndex(jobData.status) : -1
  const isDone      = jobData?.status === 'done'
  const isFailed    = jobData?.status === 'failed'
  const progress    = jobData?.progress || 0

  return (
    <main className="root">

      {/* ── Ambient background ── */}
      <div className="bg-layer">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
        <div className="scanlines" />
        {mounted && particles.map(p => (
          <div key={p.id} className="particle" style={{
            left: p.left, top: p.top,
            width: p.size, height: p.size,
            opacity: p.opacity,
            animationDelay: p.delay,
            animationDuration: p.duration,
          }} />
        ))}
      </div>

      {/* ── Header ── */}
      <header className="header">
        <div className="logo">
          <div className="logo-mark">
            <span className="logo-pulse" />
            <span className="logo-icon">▶</span>
          </div>
          <div className="logo-wordmark">
            <span className="logo-ai">AI</span>
            <span className="logo-demo">Demo</span>
            <span className="logo-narrator">Narrator</span>
          </div>
        </div>
        <nav className="nav">
          <span className="nav-item active">Web App</span>
          <span className="nav-item soon">Extension <em>soon</em></span>
          <span className="nav-item soon">Desktop <em>soon</em></span>
        </nav>
      </header>

      <div className="content">

        {/* ── Hero (upload screen) ── */}
        {!jobId && (
          <section className="hero">
            <div className="hero-badge">
              <span className="badge-dot" />
              open-source · free tier · no mic needed
            </div>
            <h1 className="hero-title">
              Give your demo<br />
              <span className="gradient-text">a voice.</span>
            </h1>
            <p className="hero-sub text-medium">
              Upload any silent demo screen recording. AI watches every frame,<br />
              writes a perfectly-timed script, and narrates it — automatically.
            </p>

            {/* Upload card */}
            <div className="upload-card">
              {/* Drop zone */}
              <div
                className={`dropzone ${dragging ? 'drag-over' : ''} ${file ? 'has-file' : ''}`}
                onDrop={onDrop}
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onClick={() => !file && fileInput.current?.click()}
              >
                <input
                  ref={fileInput}
                  type="file"
                  accept="video/*"
                  style={{ display: 'none' }}
                  onChange={e => { setFile(e.target.files[0]); setError('') }}
                />

                {file ? (
                  <div className="file-preview">
                    <div className="file-icon-wrap">
                      <span className="file-icon">▶</span>
                      <div className="file-icon-ring" />
                    </div>
                    <div className="file-meta">
                      <div className="file-name">{file.name}</div>
                      <div className="file-size">{(file.size / 1024 / 1024).toFixed(1)} MB · ready to process</div>
                    </div>
                    <button className="file-remove" onClick={e => { e.stopPropagation(); setFile(null) }}>
                      ✕
                    </button>
                  </div>
                ) : (
                  <div className="drop-idle">
                    <div className="drop-visual">
                      <div className="drop-circle drop-c1" />
                      <div className="drop-circle drop-c2" />
                      <div className="drop-circle drop-c3" />
                      <span className="drop-arrow">⬆</span>
                    </div>
                    <p className="drop-label">Drop your demo video here</p>
                    <p className="drop-sub">or <span className="drop-link" onClick={() => fileInput.current?.click()}>browse files</span></p>
                    <p className="drop-formats">mp4 · mov · mkv · webm · avi &nbsp;·&nbsp; max 500 MB</p>
                  </div>
                )}
              </div>

              {/* Context */}
              <div className="context-field">
                <label className="context-label">
                  <span className="label-icon">✦</span>
                  Context <span className="label-optional">(optional — helps AI narrate better)</span>
                </label>
                <textarea
                  className="context-input"
                  rows={2}
                  placeholder="e.g. This is a React todo app demo showing CRUD operations and user authentication..."
                  value={context}
                  onChange={e => setContext(e.target.value)}
                />
              </div>

              {error && (
                <div className="error-banner">
                  <span className="error-icon">⚠</span>
                  {error}
                </div>
              )}

              <button
                className="btn-generate"
                onClick={handleUpload}
                disabled={!file || uploading}
              >
                {uploading ? (
                  <><span className="btn-spinner">◌</span> Uploading...</>
                ) : (
                  <><span className="btn-icon">▶</span> Generate Narration</>
                )}
              </button>
            </div>

            {/* How it works */}
            <div className="how-it-works">
              <p className="section-label">*** How it works</p>
              <div className="steps">
                {[
                  { n: '01', icon: '⬆', title: 'Upload',   desc: 'Any silent demo screen recording' },
                  { n: '02', icon: '◎', title: 'Analyze',  desc: 'Gemini Vision reads frames' },
                  { n: '03', icon: '≋', title: 'Script',   desc: 'AI writes timed narration' },
                  { n: '04', icon: '◈', title: 'Voice',    desc: 'Kokoro TTS speaks it' },
                  { n: '05', icon: '⬇', title: 'Download', desc: 'Final MP4 ready to share' },
                ].map((s, i) => (
                  <div key={s.n} className="step">
                    <div className="step-num">{s.n}</div>
                    <div className="step-icon">{s.icon}</div>
                    <div className="step-title">{s.title}</div>
                    <div className="step-desc">{s.desc}</div>
                    {i < 4 && <div className="step-arrow">→</div>}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ── Pipeline progress screen ── */}
        {jobId && (
          <section className="pipeline-screen">

            {/* Job ID */}
            <div className="job-header">
              <div className="job-id">
                <span className="job-id-label">job</span>
                <span className="job-id-value">{jobId.slice(0, 8)}</span>
                <span className={`job-status-dot ${isDone ? 'done' : isFailed ? 'failed' : 'running'}`} />
              </div>
              <div className="job-pct">{progress}%</div>
            </div>

            {/* Progress bar */}
            <div className="progress-track">
              <div
                className={`progress-fill ${isDone ? 'done' : isFailed ? 'failed' : ''}`}
                style={{ width: `${progress}%` }}
              >
                {!isDone && !isFailed && <div className="progress-glow" />}
              </div>
            </div>

            {/* Stages */}
            <div className="stages">
              {STAGES.map((stage, i) => {
                const done   = i < stageIdx || isDone
                const active = i === stageIdx && !isDone && !isFailed
                return (
                  <div key={stage.key} className={`stage-row ${done ? 'done' : active ? 'active' : 'pending'}`}>
                    <div className="stage-indicator">
                      {done   && <span className="stage-check">✓</span>}
                      {active && <span className="stage-spin">◌</span>}
                      {!done && !active && <span className="stage-idle">{stage.icon}</span>}
                    </div>
                    <div className="stage-info">
                      <div className="stage-name">{stage.label}</div>
                      <div className="stage-desc">{stage.desc}</div>
                    </div>
                    {active && (
                      <div className="stage-activity">
                        <span className="activity-bar" style={{ animationDelay: '0s' }} />
                        <span className="activity-bar" style={{ animationDelay: '.2s' }} />
                        <span className="activity-bar" style={{ animationDelay: '.4s' }} />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Status message */}
            <div className={`status-line ${isFailed ? 'failed' : isDone ? 'done' : ''}`}>
              <span className="status-prefix">{isFailed ? '✕' : isDone ? '✦' : '›'}</span>
              <span>{isFailed ? jobData?.error : jobData?.message || '...'}</span>
            </div>

            {/* Actions */}
            {isDone && (
              <div className="result-actions">
                <button className="btn-download" onClick={handleDownload}>
                  <span className="btn-icon">⬇</span>
                  Download Narrated Video
                </button>
                <button className="btn-reset" onClick={handleReset}>
                  <span>+</span> New Demo
                </button>
              </div>
            )}

            {isFailed && (
              <div className="result-actions">
                <button className="btn-reset full" onClick={handleReset}>
                  ← Try Again
                </button>
              </div>
            )}

          </section>
        )}

      </div>

      <footer className="footer">
        <span>AI Demo Narrator · open source · free tier friendly</span>
      </footer>

      <style jsx>{`
        /* ════════════════════════════════════════
           DESIGN SYSTEM
        ════════════════════════════════════════ */
        :root {
          --bg:        #060812;
          --surface:   #0d1020;
          --surface2:  #131726;
          --border:    rgba(255,255,255,.06);
          --border2:   rgba(255,255,255,.1);
          --accent:    #6ee7ff;
          --accent2:   #a78bfa;
          --accent3:   #34d399;
          --text:      #e8eaf2;
          --muted:     #4b5270;
          --muted2:    #6b7399;
          --danger:    #f87171;
          --success:   #34d399;
          --radius:    12px;
          --radius-sm: 8px;
          --mono: 'JetBrains Mono', 'Fira Code', monospace;
          --display: 'Space Mono', monospace;
        }

        * { box-sizing: border-box; margin: 0; padding: 0; }

        /* ── Root ── */
        .root {
          min-height: 100vh;
          background: var(--bg);
          color: var(--text);
          font-family: var(--mono);
          display: flex;
          flex-direction: column;
          align-items: center;
          position: relative;
          overflow-x: hidden;
        }

        /* ── Background ── */
        .bg-layer {
          position: fixed;
          inset: 0;
          pointer-events: none;
          z-index: 0;
          overflow: hidden;
        }

        .orb {
          position: absolute;
          border-radius: 50%;
          filter: blur(80px);
          opacity: .18;
        }
        .orb-1 {
          width: 600px; height: 600px;
          background: radial-gradient(circle, #6ee7ff, transparent);
          top: -200px; left: -200px;
          animation: orbFloat 12s ease-in-out infinite alternate;
        }
        .orb-2 {
          width: 500px; height: 500px;
          background: radial-gradient(circle, #a78bfa, transparent);
          bottom: -100px; right: -100px;
          animation: orbFloat 15s ease-in-out infinite alternate-reverse;
        }
        .orb-3 {
          width: 300px; height: 300px;
          background: radial-gradient(circle, #34d399, transparent);
          top: 50%; left: 60%;
          animation: orbFloat 10s ease-in-out infinite alternate;
          opacity: .1;
        }

        @keyframes orbFloat {
          from { transform: translate(0, 0) scale(1); }
          to   { transform: translate(40px, 30px) scale(1.1); }
        }

        .scanlines {
          position: absolute;
          inset: 0;
          background: repeating-linear-gradient(
            0deg,
            transparent,
            transparent 2px,
            rgba(255,255,255,.008) 2px,
            rgba(255,255,255,.008) 4px
          );
        }

        .particle {
          position: absolute;
          border-radius: 50%;
          background: var(--accent);
          animation: particleDrift linear infinite;
        }
        @keyframes particleDrift {
          0%   { transform: translateY(0) scale(1);   opacity: .15; }
          50%  { transform: translateY(-40px) scale(1.5); opacity: .4; }
          100% { transform: translateY(0) scale(1);   opacity: .15; }
        }

        /* ── Header ── */
        .header {
          width: 100%;
          max-width: 900px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 1.5rem 1.5rem 1rem;
          border-bottom: 1px solid var(--border);
          position: relative;
          z-index: 10;
        }

        .logo { display: flex; align-items: center; gap: .75rem; }
        .logo-mark {
          position: relative;
          width: 32px; height: 32px;
          display: flex; align-items: center; justify-content: center;
        }
        .logo-pulse {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          border: 1px solid var(--accent);
          animation: logoPulse 2s ease-in-out infinite;
        }
        @keyframes logoPulse {
          0%, 100% { opacity: .5; transform: scale(1); }
          50%       { opacity: 1;  transform: scale(1.15); }
        }
        .logo-icon { font-size: .8rem; color: var(--accent); position: relative; z-index: 1; }

        .logo-wordmark { display: flex; align-items: baseline; gap: .2rem; font-family: var(--display); font-size: .9rem; font-weight: 700; }
        .logo-ai       { color: var(--accent); }
        .logo-demo     { color: var(--accent2); }
        .logo-narrator { color: var(--text); opacity: .8; }

        .nav { display: flex; gap: .5rem; align-items: center; }
        .nav-item {
          font-size: .6rem;
          padding: .3rem .75rem;
          border-radius: 100px;
          border: 1px solid var(--border);
          color: var(--muted);
          letter-spacing: .1em;
          cursor: default;
          transition: all .2s;
        }
        .nav-item.active {
          border-color: var(--accent);
          color: var(--accent);
          background: rgba(110,231,255,.07);
        }
        .nav-item.soon { opacity: .4; }
        .nav-item em { font-style: normal; font-size: .5rem; color: var(--accent2); margin-left: .3rem; vertical-align: super; }

        /* ── Content ── */
        .content {
          width: 100%;
          max-width: 900px;
          padding: 0 1.5rem 4rem;
          position: relative;
          z-index: 5;
        }

        /* ── Hero ── */
        .hero { padding-top: 4rem; }

        .hero-badge {
          display: inline-flex;
          align-items: center;
          gap: .5rem;
          font-size: .62rem;
          color: var(--muted2);
          letter-spacing: .12em;
          border: 1px solid var(--border2);
          padding: .35rem .85rem;
          border-radius: 100px;
          margin-bottom: 1.75rem;
          background: rgba(255,255,255,.02);
        }
        .badge-dot {
          width: 6px; height: 6px;
          background: var(--accent3);
          border-radius: 50%;
          animation: blink 2s ease-in-out infinite;
        }
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50%       { opacity: .3; }
        }

        .hero-title {
          font-family: var(--display);
          font-size: clamp(2.6rem, 6vw, 4.2rem);
          line-height: 1.05;
          letter-spacing: -.03em;
          margin-bottom: 1.25rem;
        }
        .gradient-text {
          background: linear-gradient(135deg, var(--accent) 0%, var(--accent2) 60%, var(--accent3) 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }

        .hero-sub {
          font-size: .82rem;
          color: var(--muted2);
          line-height: 1.8;
          margin-bottom: 3rem;
          max-width: 520px;
        }

        /* ── Upload Card ── */
        .upload-card {
          background: var(--surface);
          border: 1px solid var(--border2);
          border-radius: var(--radius);
          padding: 2rem;
          margin-bottom: 3rem;
          backdrop-filter: blur(20px);
          box-shadow: 0 0 0 1px rgba(110,231,255,.05), 0 24px 64px rgba(0,0,0,.4);
          position: relative;
          overflow: hidden;
        }
        .upload-card::before {
          content: '';
          position: absolute;
          top: 0; left: 0; right: 0;
          height: 1px;
          background: linear-gradient(90deg, transparent, var(--accent), transparent);
          opacity: .4;
        }

        /* Drop zone */
        .dropzone {
          border: 1px dashed rgba(110,231,255,.2);
          border-radius: var(--radius-sm);
          padding: 3rem 2rem;
          text-align: center;
          cursor: pointer;
          transition: all .25s ease;
          margin-bottom: 1.5rem;
          position: relative;
          overflow: hidden;
        }
        .dropzone:hover, .dropzone.drag-over {
          border-color: var(--accent);
          background: rgba(110,231,255,.04);
          box-shadow: inset 0 0 30px rgba(110,231,255,.04);
        }
        .dropzone.has-file {
          border-style: solid;
          border-color: rgba(52,211,153,.3);
          background: rgba(52,211,153,.03);
          cursor: default;
        }

        /* Drop idle state */
        .drop-idle { display: flex; flex-direction: column; align-items: center; gap: .5rem; }
        .drop-visual {
          position: relative;
          width: 64px; height: 64px;
          display: flex; align-items: center; justify-content: center;
          margin-bottom: .75rem;
        }
        .drop-circle {
          position: absolute;
          border-radius: 50%;
          border: 1px solid rgba(110,231,255,.2);
          animation: ripple 3s ease-out infinite;
        }
        .drop-c1 { width: 64px; height: 64px; animation-delay: 0s; }
        .drop-c2 { width: 44px; height: 44px; animation-delay: .5s; }
        .drop-c3 { width: 24px; height: 24px; animation-delay: 1s; }
        @keyframes ripple {
          0%   { transform: scale(.8); opacity: 0; }
          50%  { opacity: 1; }
          100% { transform: scale(1.2); opacity: 0; }
        }
        .drop-arrow { font-size: 1.4rem; color: var(--accent); position: relative; z-index: 1; }
        .drop-label { font-size: .85rem; color: var(--text); }
        .drop-sub   { font-size: .75rem; color: var(--muted); }
        .drop-link  { color: var(--accent); cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
        .drop-formats { font-size: .6rem; color: var(--muted); letter-spacing: .1em; margin-top: .25rem; }

        /* File preview */
        .file-preview {
          display: flex;
          align-items: center;
          gap: 1.25rem;
          text-align: left;
          justify-content: center;
        }
        .file-icon-wrap {
          position: relative;
          width: 44px; height: 44px;
          display: flex; align-items: center; justify-content: center;
        }
        .file-icon { font-size: 1.2rem; color: var(--accent3); position: relative; z-index: 1; }
        .file-icon-ring {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          border: 1px solid var(--accent3);
          opacity: .4;
          animation: logoPulse 2s ease-in-out infinite;
        }
        .file-meta { flex: 1; }
        .file-name { font-size: .82rem; color: var(--text); font-weight: 500; margin-bottom: .25rem; word-break: break-all; }
        .file-size { font-size: .65rem; color: var(--accent3); }
        .file-remove {
          background: none;
          border: 1px solid var(--border2);
          color: var(--muted);
          width: 28px; height: 28px;
          border-radius: 50%;
          cursor: pointer;
          font-size: .65rem;
          transition: all .2s;
          display: flex; align-items: center; justify-content: center;
          flex-shrink: 0;
        }
        .file-remove:hover { border-color: var(--danger); color: var(--danger); }

        /* Context field */
        .context-field { margin-bottom: 1.5rem; }
        .context-label {
          display: flex;
          align-items: center;
          gap: .4rem;
          font-size: .62rem;
          color: var(--accent);
          letter-spacing: .12em;
          margin-bottom: .6rem;
        }
        .label-icon { color: var(--accent2); }
        .label-optional { color: var(--muted); font-size: .58rem; }
        .context-input {
          width: 100%;
          background: rgba(0,0,0,.3);
          border: 1px solid var(--border2);
          border-radius: var(--radius-sm);
          padding: .8rem 1rem;
          color: var(--text);
          font-family: var(--mono);
          font-size: .78rem;
          resize: vertical;
          outline: none;
          transition: border-color .2s, box-shadow .2s;
          line-height: 1.6;
        }
        .context-input:focus {
          border-color: rgba(110,231,255,.4);
          box-shadow: 0 0 0 3px rgba(110,231,255,.06);
        }
        .context-input::placeholder { color: var(--muted); }

        /* Error */
        .error-banner {
          display: flex;
          align-items: center;
          gap: .6rem;
          color: var(--danger);
          font-size: .72rem;
          background: rgba(248,113,113,.06);
          border: 1px solid rgba(248,113,113,.2);
          border-radius: var(--radius-sm);
          padding: .7rem 1rem;
          margin-bottom: 1.25rem;
        }
        .error-icon { font-size: .9rem; }

        /* Generate button */
        .btn-generate {
          width: 100%;
          background: linear-gradient(135deg, var(--accent) 0%, var(--accent2) 100%);
          color: #000;
          border: none;
          padding: 1rem 2rem;
          font-family: var(--mono);
          font-size: .82rem;
          font-weight: 700;
          letter-spacing: .12em;
          border-radius: var(--radius-sm);
          cursor: pointer;
          transition: all .2s ease;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: .6rem;
          position: relative;
          overflow: hidden;
        }
        .btn-generate::after {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(135deg, rgba(255,255,255,.15), transparent);
          opacity: 0;
          transition: opacity .2s;
        }
        .btn-generate:hover:not(:disabled)::after { opacity: 1; }
        .btn-generate:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 8px 30px rgba(110,231,255,.25); }
        .btn-generate:disabled { opacity: .35; cursor: not-allowed; }
        .btn-icon   { font-size: 1rem; }
        .btn-spinner { animation: spin 1s linear infinite; display: inline-block; }
        @keyframes spin { to { transform: rotate(360deg); } }

        /* ── How it works ── */
        .how-it-works { padding-bottom: 2rem; }
        .section-label {
          font-size: .72rem;
          color: var(--accent);
          letter-spacing: .15em;
          margin-bottom: 1.5rem;
        }
        .steps {
          display: flex;
          align-items: flex-start;
          position: relative;
        }
        .step {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          position: relative;
          padding: 0 .5rem;
        }
        .step-num {
          font-size: .58rem;
          color: var(--accent);
          letter-spacing: .15em;
          margin-bottom: .5rem;
        }
        .step-icon {
          width: 40px; height: 40px;
          display: flex; align-items: center; justify-content: center;
          font-size: 1.1rem;
          color: var(--accent);
          border: 1px solid rgba(110,231,255,.2);
          border-radius: 50%;
          margin-bottom: .75rem;
          background: rgba(110,231,255,.04);
        }
        .step-title { font-size: .75rem; font-weight: 700; margin-bottom: .3rem; }
        .step-desc  { font-size: .62rem; color: var(--muted2); line-height: 1.5; }
        .step-arrow {
          position: absolute;
          right: -8px;
          top: 32px;
          color: var(--muted);
          font-size: .8rem;
          z-index: 1;
        }

        /* ══════════════════════════════════════
           PIPELINE SCREEN
        ══════════════════════════════════════ */
        .pipeline-screen {
          padding-top: 3rem;
          max-width: 620px;
          margin: 0 auto;
        }

        .job-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 1rem;
        }
        .job-id {
          display: flex;
          align-items: center;
          gap: .5rem;
          font-size: .7rem;
        }
        .job-id-label { color: var(--muted); letter-spacing: .1em; }
        .job-id-value { color: var(--accent); font-family: var(--display); }
        .job-status-dot {
          width: 7px; height: 7px;
          border-radius: 50%;
        }
        .job-status-dot.running { background: var(--accent); animation: blink 1.2s ease-in-out infinite; }
        .job-status-dot.done    { background: var(--success); }
        .job-status-dot.failed  { background: var(--danger); }
        .job-pct {
          font-family: var(--display);
          font-size: 1.1rem;
          color: var(--accent);
        }

        /* Progress track */
        .progress-track {
          height: 3px;
          background: rgba(255,255,255,.06);
          border-radius: 100px;
          overflow: visible;
          margin-bottom: 2.5rem;
          position: relative;
        }
        .progress-fill {
          height: 100%;
          border-radius: 100px;
          background: linear-gradient(90deg, var(--accent2), var(--accent));
          transition: width .8s cubic-bezier(.4,0,.2,1);
          position: relative;
        }
        .progress-fill.done   { background: linear-gradient(90deg, var(--accent3), var(--accent)); }
        .progress-fill.failed { background: var(--danger); }
        .progress-glow {
          position: absolute;
          right: -2px; top: -3px;
          width: 8px; height: 8px;
          border-radius: 50%;
          background: var(--accent);
          box-shadow: 0 0 12px var(--accent), 0 0 24px var(--accent);
        }

        /* Stages */
        .stages {
          display: flex;
          flex-direction: column;
          gap: .25rem;
          margin-bottom: 1.5rem;
        }
        .stage-row {
          display: flex;
          align-items: center;
          gap: 1rem;
          padding: .85rem 1.1rem;
          border-radius: var(--radius-sm);
          border: 1px solid transparent;
          transition: all .3s ease;
        }
        .stage-row.done {
          background: rgba(52,211,153,.04);
          border-color: rgba(52,211,153,.1);
        }
        .stage-row.active {
          background: rgba(110,231,255,.06);
          border-color: rgba(110,231,255,.2);
          box-shadow: 0 0 20px rgba(110,231,255,.06);
        }
        .stage-row.pending { opacity: .3; }

        .stage-indicator {
          width: 24px; height: 24px;
          display: flex; align-items: center; justify-content: center;
          flex-shrink: 0;
        }
        .stage-check { color: var(--success); font-size: .8rem; }
        .stage-spin  { color: var(--accent); font-size: 1rem; animation: spin 1.5s linear infinite; }
        .stage-idle  { color: var(--muted); font-size: .8rem; }

        .stage-info { flex: 1; }
        .stage-name { font-size: .78rem; font-weight: 600; margin-bottom: .15rem; }
        .stage-desc { font-size: .62rem; color: var(--muted2); }
        .stage-row.done .stage-name  { color: var(--success); }
        .stage-row.active .stage-name { color: var(--accent); }

        /* Activity bars */
        .stage-activity {
          display: flex;
          align-items: flex-end;
          gap: 3px;
          height: 16px;
        }
        .activity-bar {
          width: 3px;
          background: var(--accent);
          border-radius: 2px;
          animation: barPulse 1s ease-in-out infinite;
        }
        @keyframes barPulse {
          0%, 100% { height: 4px;  opacity: .4; }
          50%       { height: 16px; opacity: 1; }
        }

        /* Status line */
        .status-line {
          display: flex;
          align-items: flex-start;
          gap: .6rem;
          font-size: .72rem;
          color: var(--muted2);
          padding: .75rem 1rem;
          background: rgba(0,0,0,.3);
          border-radius: var(--radius-sm);
          border-left: 2px solid var(--border2);
          margin-bottom: 1.5rem;
          line-height: 1.5;
        }
        .status-line.done   { border-color: var(--success); color: var(--success); }
        .status-line.failed { border-color: var(--danger);  color: var(--danger); }
        .status-prefix { flex-shrink: 0; }

        /* Result actions */
        .result-actions { display: flex; gap: .75rem; }

        .btn-download {
          flex: 1;
          background: linear-gradient(135deg, var(--accent3) 0%, var(--accent) 100%);
          color: #000;
          border: none;
          padding: 1rem 1.5rem;
          font-family: var(--mono);
          font-size: .8rem;
          font-weight: 700;
          letter-spacing: .1em;
          border-radius: var(--radius-sm);
          cursor: pointer;
          transition: all .2s;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: .6rem;
        }
        .btn-download:hover { transform: translateY(-2px); box-shadow: 0 8px 30px rgba(52,211,153,.25); }

        .btn-reset {
          background: transparent;
          color: var(--muted2);
          border: 1px solid var(--border2);
          padding: 1rem 1.5rem;
          font-family: var(--mono);
          font-size: .75rem;
          letter-spacing: .08em;
          border-radius: var(--radius-sm);
          cursor: pointer;
          transition: all .2s;
          display: flex;
          align-items: center;
          gap: .4rem;
          white-space: nowrap;
        }
        .btn-reset.full { flex: 1; justify-content: center; }
        .btn-reset:hover { border-color: var(--accent); color: var(--accent); }

        /* ── Footer ── */
        .footer {
          margin-top: auto;
          padding: 2rem 1.5rem;
          font-size: .58rem;
          color: var(--muted);
          letter-spacing: .12em;
          position: relative;
          z-index: 5;
          border-top: 1px solid var(--border);
          width: 100%;
          text-align: center;
        }

        /* ── Responsive ── */
        @media (max-width: 640px) {
          .steps { flex-wrap: wrap; gap: 1.5rem; }
          .step  { min-width: 40%; }
          .step-arrow { display: none; }
          .result-actions { flex-direction: column; }
          .hero-title { font-size: 2.2rem; }
          .nav-item.soon { display: none; }
        }
      `}</style>
    </main>
  )
}