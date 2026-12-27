import React from 'react'
import {
  Activity,
  ArrowRight,
  Brain,
  CheckCircle2,
  FileText,
  Wallet,
  Zap,
} from 'lucide-react'
import './LandingPage.css'

export default function LandingPage({ onLaunch }) {
  return (
    <div className="landing-page">
      <nav className="landing-nav">
        <div className="landing-brand">
          <div className="landing-logo">
            <Activity size={23} />
          </div>
          <div>
            <strong>VOXNEXUS</strong>
            <span>PERSONAL ERP</span>
          </div>
        </div>

        <div className="landing-nav-links">
          <a href="#features">Features</a>
          <a href="#about">About</a>
          <button onClick={onLaunch} className="launch-nav-button">
            Launch App <ArrowRight size={16} />
          </button>
        </div>
      </nav>

      <main>
        <section className="landing-hero">
          <div className="hero-content">
            <div className="hero-badge">
              <Zap size={14} /> YOUR PERSONAL INTELLIGENCE WORKSPACE
            </div>

            <h1>
              Your life.
              <br />
              Organised.
              <br />
              <span>Intelligently.</span>
            </h1>

            <p className="hanging-quote">
              <span className="quote-mark-open">“</span>Capture your thoughts, organise your tasks,
              manage your money and rediscover information
              with one intelligent personal workspace.<span className="quote-mark-close">”</span>
            </p>

            <div className="hero-buttons">
              <button onClick={onLaunch} className="hero-primary-button">
                Launch VoxNexus <ArrowRight size={18} />
              </button>
              <a href="#features" className="hero-secondary-button">
                Explore features
              </a>
            </div>

            <div className="hero-trust">
              <CheckCircle2 size={16} />
              Your notes stay in your browser
            </div>
          </div>

          <div className="hero-preview">
            <div className="preview-window">
              <div className="preview-top">
                <div className="preview-dots">
                  <span /><span /><span />
                </div>
                <span>VOXNEXUS WORKSPACE</span>
              </div>

              <div className="preview-body">
                <div className="preview-sidebar">
                  <div className="preview-brand">V</div>
                  <div className="preview-side-active"><Activity size={17} /></div>
                  <div><FileText size={17} /></div>
                  <div><Wallet size={17} /></div>
                  <div><Brain size={17} /></div>
                </div>

                <div className="preview-main">
                  <span className="preview-caption">YOUR OVERVIEW</span>
                  <h3>Good to see you.</h3>
                  <p>Your personal command centre.</p>

                  <div className="preview-cards">
                    <div>
                      <FileText size={17} />
                      <span>Total notes</span>
                      <strong>24</strong>
                    </div>
                    <div>
                      <Wallet size={17} />
                      <span>Total spent</span>
                      <strong>₹8,450</strong>
                    </div>
                  </div>

                  <div className="preview-note">
                    <span>QUICK CAPTURE</span>
                    <strong>What's on your mind?</strong>
                    <div className="preview-input">Write your thoughts here...</div>
                    <div className="preview-process">✦ Process note</div>
                  </div>
                </div>
              </div>
            </div>
            <div className="preview-floating-card">
              <CheckCircle2 size={19} />
              <div>
                <strong>Everything organised</strong>
                <span>One workspace. More clarity.</span>
              </div>
            </div>
          </div>
        </section>

        <section className="landing-features" id="features">
          <div className="landing-section-heading">
            <span>BUILT FOR YOUR EVERYDAY LIFE</span>
            <h2>Everything in one place.</h2>
            <p>Turn scattered thoughts into organised information.</p>
          </div>

          <div className="landing-feature-grid">
            <Feature
              icon={<Activity size={23} />}
              title="Capture"
              description="Write or speak naturally. Save your thoughts in seconds."
            />
            <Feature
              icon={<FileText size={23} />}
              title="Ledger"
              description="Keep your notes, people, tasks and records organised."
            />
            <Feature
              icon={<Wallet size={23} />}
              title="Dispatch"
              description="Prepare useful actions and progress reports."
            />
            <Feature
              icon={<Brain size={23} />}
              title="Memory"
              description="Find important details from your saved notes."
            />
          </div>
        </section>

        <section className="landing-cta" id="about">
          <span>READY TO GET ORGANISED?</span>
          <h2>Make room for what matters.</h2>
          <p>Your personal workspace is just one click away.</p>
          <button onClick={onLaunch} className="hero-primary-button">
            Get started <ArrowRight size={18} />
          </button>
        </section>
      </main>

      <footer className="landing-footer">
        <strong>VOXNEXUS</strong>
        <span>Your personal intelligence workspace.</span>
        <span>© 2026 VoxNexus</span>
      </footer>
    </div>
  )
}

function Feature({ icon, title, description }) {
  return (
    <article className="landing-feature-card">
      <div className="feature-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{description}</p>
    </article>
  )
}
