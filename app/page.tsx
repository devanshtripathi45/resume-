'use client';

import { useState, useCallback, useRef } from 'react';
import { Upload, Briefcase, Zap, Globe, MapPin, ExternalLink, ChevronRight, Star, Sparkles, Brain, Search, Clock, Building2, DollarSign, Tag, CheckCircle, AlertCircle, Loader2, X, Filter } from 'lucide-react';

// ---- Types ----
interface ResumeAnalysis {
  skills: string[];
  frameworks: string[];
  languages: string[];
  experience_level: string;
  years_of_experience: string;
  job_titles: string[];
  industries: string[];
  education: string;
  summary: string;
  missing_skills: string[];
  search_queries: string[];
  groq_not_configured?: boolean;
}

interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  is_remote: boolean;
  employment_type: string;
  posted_at: string | null;
  apply_link: string;
  description: string;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string;
  salary_period: string | null;
  logo: string | null;
  required_skills: string[];
}

type Step = 'upload' | 'analyzing' | 'results';

// ---- Step Indicator ----
function StepIndicator({ current }: { current: Step }) {
  const steps = [
    { id: 'upload', label: 'Upload Resume', icon: <Upload size={16} /> },
    { id: 'analyzing', label: 'AI Analysis', icon: <Brain size={16} /> },
    { id: 'results', label: 'Job Matches', icon: <Briefcase size={16} /> },
  ];
  const idx = { upload: 0, analyzing: 1, results: 2 };
  const cur = idx[current];

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0, marginBottom: 40 }}>
      {steps.map((s, i) => (
        <div key={s.id} style={{ display: 'flex', alignItems: 'center' }}>
          <div style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
          }}>
            <div style={{
              width: 40, height: 40, borderRadius: '50%',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: i <= cur
                ? 'linear-gradient(135deg, #6366f1, #8b5cf6)'
                : 'rgba(255,255,255,0.05)',
              border: i <= cur ? 'none' : '1px solid rgba(255,255,255,0.1)',
              color: i <= cur ? 'white' : '#64748b',
              transition: 'all 0.4s ease',
              boxShadow: i <= cur ? '0 0 20px rgba(99,102,241,0.4)' : 'none',
            }}>
              {s.icon}
            </div>
            <span style={{
              fontSize: 12, fontWeight: i === cur ? 600 : 400,
              color: i === cur ? '#a5b4fc' : '#475569',
              whiteSpace: 'nowrap',
            }}>{s.label}</span>
          </div>
          {i < steps.length - 1 && (
            <div style={{
              width: 100, height: 2, margin: '0 8px', marginBottom: 24,
              background: i < cur
                ? 'linear-gradient(90deg, #6366f1, #8b5cf6)'
                : 'rgba(255,255,255,0.06)',
              transition: 'background 0.4s ease',
            }} />
          )}
        </div>
      ))}
    </div>
  );
}

// ---- Upload Zone ----
function UploadZone({ onAnalyzed }: { onAnalyzed: (analysis: ResumeAnalysis, jobs: Job[]) => void }) {
  const [dragOver, setDragOver] = useState(false);
  const [status, setStatus] = useState<'idle' | 'parsing' | 'analyzing' | 'searching' | 'error'>('idle');
  const [statusMsg, setStatusMsg] = useState('');
  const [location, setLocation] = useState('');
  const [jobType, setJobType] = useState('all');
  const [fileName, setFileName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(async (file: File) => {
    const allowed = ['.pdf', '.docx', '.doc', '.txt'];
    const ext = '.' + file.name.split('.').pop()?.toLowerCase();
    if (!allowed.includes(ext)) {
      setStatus('error');
      setStatusMsg('Only PDF, DOCX, or TXT files are supported.');
      return;
    }
    setFileName(file.name);
    setStatus('parsing');
    setStatusMsg('Reading your resume...');

    try {
      // Step 1: Parse
      const fd = new FormData();
      fd.append('resume', file);
      const parseRes = await fetch('/api/parse-resume', { method: 'POST', body: fd });
      const parseData = await parseRes.json();
      if (!parseData.success) throw new Error(parseData.error || 'Parse failed');

      // Step 2: Analyze
      setStatus('analyzing');
      setStatusMsg('AI is analyzing your resume...');
      const analyzeRes = await fetch('/api/analyze-resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resumeText: parseData.text }),
      });
      const analysis: ResumeAnalysis = await analyzeRes.json();
      if (!analyzeRes.ok) throw new Error((analysis as { error?: string }).error || 'Analysis failed');

      // Step 3: Search
      setStatus('searching');
      setStatusMsg('Searching jobs matching your profile...');
      const jobRes = await fetch('/api/search-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          queries: analysis.search_queries?.length ? analysis.search_queries : analysis.job_titles,
          location,
          jobType,
        }),
      });
      const jobData = await jobRes.json();
      const jobs: Job[] = jobData.jobs || [];

      onAnalyzed(analysis, jobs);
    } catch (err: unknown) {
      setStatus('error');
      setStatusMsg((err as Error).message || 'Something went wrong. Please try again.');
    }
  }, [location, jobType, onAnalyzed]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  if (status === 'parsing' || status === 'analyzing' || status === 'searching') {
    return <LoadingState status={status} msg={statusMsg} />;
  }

  return (
    <div style={{ maxWidth: 600, margin: '0 auto' }}>
      {/* Filters */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 24 }}>
        <div style={{ flex: 1 }}>
          <label style={{ display: 'block', fontSize: 13, color: '#94a3b8', marginBottom: 6, fontWeight: 500 }}>
            📍 Preferred Location (optional)
          </label>
          <input
            type="text"
            placeholder="e.g. Mumbai, Bangalore, Remote"
            value={location}
            onChange={e => setLocation(e.target.value)}
            style={{
              width: '100%', padding: '10px 14px', borderRadius: 10,
              background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
              color: '#f1f5f9', fontSize: 14, outline: 'none',
              fontFamily: 'Inter, sans-serif',
            }}
          />
        </div>
        <div style={{ flex: 1 }}>
          <label style={{ display: 'block', fontSize: 13, color: '#94a3b8', marginBottom: 6, fontWeight: 500 }}>
            💼 Job Type
          </label>
          <select
            value={jobType}
            onChange={e => setJobType(e.target.value)}
            style={{
              width: '100%', padding: '10px 14px', borderRadius: 10,
              background: 'rgba(15,20,30,0.9)', border: '1px solid rgba(255,255,255,0.1)',
              color: '#f1f5f9', fontSize: 14, outline: 'none', cursor: 'pointer',
              fontFamily: 'Inter, sans-serif',
            }}
          >
            <option value="all">All Types</option>
            <option value="fulltime">Full Time</option>
            <option value="parttime">Part Time</option>
            <option value="internship">Internship</option>
            <option value="contractor">Contract</option>
          </select>
        </div>
      </div>

      {/* Drop Zone */}
      <div
        className={`upload-zone${dragOver ? ' dragover' : ''}`}
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
      >
        <input
          ref={inputRef} type="file" accept=".pdf,.docx,.doc,.txt"
          style={{ display: 'none' }}
          onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
        />
        <div className="float-animate" style={{ marginBottom: 20 }}>
          <div style={{
            width: 80, height: 80, margin: '0 auto', borderRadius: '50%',
            background: 'linear-gradient(135deg, rgba(99,102,241,0.2), rgba(139,92,246,0.2))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: '1px solid rgba(99,102,241,0.3)',
          }}>
            <Upload size={36} style={{ color: '#818cf8' }} />
          </div>
        </div>
        <h3 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, color: '#f1f5f9' }}>
          Drop your resume here
        </h3>
        <p style={{ color: '#64748b', fontSize: 14, marginBottom: 16 }}>
          or click to browse files
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}>
          {['PDF', 'DOCX', 'TXT'].map(f => (
            <span key={f} style={{
              padding: '4px 12px', borderRadius: 20, background: 'rgba(99,102,241,0.12)',
              border: '1px solid rgba(99,102,241,0.25)', color: '#a5b4fc', fontSize: 12, fontWeight: 600,
            }}>{f}</span>
          ))}
        </div>
      </div>

      {/* Error */}
      {status === 'error' && (
        <div style={{
          marginTop: 16, padding: '12px 16px', borderRadius: 12,
          background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
          display: 'flex', alignItems: 'center', gap: 10,
        }}>
          <AlertCircle size={16} style={{ color: '#f87171', flexShrink: 0 }} />
          <span style={{ color: '#f87171', fontSize: 14 }}>{statusMsg}</span>
        </div>
      )}

      {/* Tips */}
      <div style={{ marginTop: 28, display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
        {[
          { icon: '🔒', text: 'Your data stays private' },
          { icon: '⚡', text: 'Results in ~15 seconds' },
          { icon: '🌍', text: 'Jobs from 50+ countries' },
        ].map(t => (
          <div key={t.text} style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '6px 14px', borderRadius: 20,
            background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)',
            fontSize: 13, color: '#64748b',
          }}>
            <span>{t.icon}</span> {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}

// ---- Loading ----
function LoadingState({ status, msg }: { status: string; msg: string }) {
  const steps = [
    { id: 'parsing', label: 'Reading Resume', icon: '📄' },
    { id: 'analyzing', label: 'AI Analysis', icon: '🤖' },
    { id: 'searching', label: 'Searching Jobs', icon: '🔍' },
  ];
  const cur = { parsing: 0, analyzing: 1, searching: 2 }[status] ?? 0;

  return (
    <div style={{ maxWidth: 420, margin: '0 auto', textAlign: 'center' }}>
      <div style={{
        width: 80, height: 80, margin: '0 auto 24px',
        borderRadius: '50%', position: 'relative',
        background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
        boxShadow: '0 0 40px rgba(99,102,241,0.4)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <Loader2 size={36} style={{ color: 'white', animation: 'spin 1s linear infinite' }} />
        <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
      </div>
      <h3 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>{msg}</h3>
      <p style={{ color: '#64748b', marginBottom: 32 }}>Please wait while we process your resume...</p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {steps.map((s, i) => (
          <div key={s.id} style={{
            display: 'flex', alignItems: 'center', gap: 12,
            padding: '14px 20px', borderRadius: 12,
            background: i === cur ? 'rgba(99,102,241,0.12)' : i < cur ? 'rgba(16,185,129,0.08)' : 'rgba(255,255,255,0.03)',
            border: `1px solid ${i === cur ? 'rgba(99,102,241,0.3)' : i < cur ? 'rgba(16,185,129,0.2)' : 'rgba(255,255,255,0.06)'}`,
          }}>
            <span style={{ fontSize: 20 }}>{s.icon}</span>
            <span style={{
              flex: 1, textAlign: 'left', fontSize: 14, fontWeight: 500,
              color: i === cur ? '#a5b4fc' : i < cur ? '#34d399' : '#475569',
            }}>{s.label}</span>
            {i < cur && <CheckCircle size={16} style={{ color: '#34d399' }} />}
            {i === cur && <Loader2 size={16} style={{ color: '#818cf8', animation: 'spin 1s linear infinite' }} />}
          </div>
        ))}
      </div>
    </div>
  );
}

// ---- Job Card ----
function JobCard({ job }: { job: Job }) {
  const typeColors: Record<string, string> = {
    FULLTIME: '#10b981', PARTTIME: '#f59e0b',
    INTERNSHIP: '#6366f1', CONTRACTOR: '#ec4899',
  };
  const typeColor = typeColors[job.employment_type] || '#6366f1';

  const timeAgo = (dateStr: string | null) => {
    if (!dateStr) return null;
    const diff = Date.now() - new Date(dateStr).getTime();
    const days = Math.floor(diff / 86400000);
    if (days === 0) return 'Today';
    if (days === 1) return '1d ago';
    if (days < 30) return `${days}d ago`;
    return `${Math.floor(days / 30)}mo ago`;
  };

  const salary = () => {
    if (!job.salary_min && !job.salary_max) return null;
    const fmt = (n: number) => n >= 1000 ? `${(n / 1000).toFixed(0)}k` : `${n}`;
    const period = job.salary_period === 'YEAR' ? '/yr' : job.salary_period === 'MONTH' ? '/mo' : '';
    if (job.salary_min && job.salary_max)
      return `${job.salary_currency} ${fmt(job.salary_min)}–${fmt(job.salary_max)}${period}`;
    if (job.salary_max) return `Up to ${job.salary_currency} ${fmt(job.salary_max)}${period}`;
    return `${job.salary_currency} ${fmt(job.salary_min!)}+${period}`;
  };

  return (
    <div className="glass-card" style={{ padding: '20px 24px' }}>
      <div style={{ display: 'flex', gap: 14, marginBottom: 12 }}>
        {/* Logo */}
        <div style={{
          width: 48, height: 48, borderRadius: 12, flexShrink: 0, overflow: 'hidden',
          background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(255,255,255,0.08)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          {job.logo ? (
            <img src={job.logo} alt={job.company} style={{ width: '100%', height: '100%', objectFit: 'contain' }} onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
          ) : (
            <Building2 size={22} style={{ color: '#6366f1' }} />
          )}
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 2, color: '#f1f5f9', lineHeight: 1.3 }}>{job.title}</h3>
          <p style={{ fontSize: 14, color: '#94a3b8', fontWeight: 500 }}>{job.company}</p>
        </div>

        {/* Employment type badge */}
        <span style={{
          padding: '4px 10px', borderRadius: 20, fontSize: 11, fontWeight: 700,
          background: `${typeColor}18`, border: `1px solid ${typeColor}40`, color: typeColor,
          height: 'fit-content', whiteSpace: 'nowrap',
        }}>
          {job.employment_type
            ? job.employment_type.charAt(0) + job.employment_type.slice(1).toLowerCase()
            : 'Full Time'}
        </span>
      </div>

      {/* Meta */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, color: '#64748b' }}>
          <MapPin size={13} /> {job.is_remote ? '🌐 Remote' : job.location}
        </span>
        {salary() && (
          <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, color: '#64748b' }}>
            <DollarSign size={13} /> {salary()}
          </span>
        )}
        {timeAgo(job.posted_at) && (
          <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, color: '#64748b' }}>
            <Clock size={13} /> {timeAgo(job.posted_at)}
          </span>
        )}
      </div>

      {/* Description */}
      {job.description && (
        <p style={{ fontSize: 13, color: '#64748b', lineHeight: 1.6, marginBottom: 14 }}>
          {job.description.slice(0, 160)}...
        </p>
      )}

      {/* Skills */}
      {job.required_skills?.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
          {job.required_skills.slice(0, 4).map(s => (
            <span key={s} className="skill-tag" style={{ fontSize: 11 }}>{s}</span>
          ))}
        </div>
      )}

      {/* Apply Button */}
      <a
        href={job.apply_link}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          padding: '10px 20px', borderRadius: 10, fontSize: 14, fontWeight: 600,
          background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
          color: 'white', textDecoration: 'none',
          transition: 'all 0.3s ease',
        }}
        onMouseEnter={e => {
          (e.currentTarget as HTMLAnchorElement).style.boxShadow = '0 8px 20px rgba(99,102,241,0.4)';
          (e.currentTarget as HTMLAnchorElement).style.transform = 'translateY(-1px)';
        }}
        onMouseLeave={e => {
          (e.currentTarget as HTMLAnchorElement).style.boxShadow = 'none';
          (e.currentTarget as HTMLAnchorElement).style.transform = 'none';
        }}
      >
        Apply Now <ExternalLink size={14} />
      </a>
    </div>
  );
}

// ---- Results Page ----
function ResultsPage({
  analysis,
  jobs,
  onReset,
}: {
  analysis: ResumeAnalysis;
  jobs: Job[];
  onReset: () => void;
}) {
  const [filter, setFilter] = useState('all');
  const levelColors: Record<string, string> = {
    'Fresher': '#6366f1', 'Junior': '#8b5cf6', 'Mid-Level': '#f59e0b',
    'Senior': '#10b981', 'Lead': '#ec4899',
  };
  const lvlColor = levelColors[analysis.experience_level] || '#6366f1';

  const filteredJobs = filter === 'remote'
    ? jobs.filter(j => j.is_remote)
    : filter === 'fulltime'
      ? jobs.filter(j => j.employment_type === 'FULLTIME')
      : filter === 'internship'
        ? jobs.filter(j => j.employment_type === 'INTERNSHIP')
        : jobs;

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto' }}>
      {/* Alert if Groq not configured */}
      {analysis.groq_not_configured && (
        <div style={{
          marginBottom: 24, padding: '14px 20px', borderRadius: 14,
          background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)',
          display: 'flex', gap: 10, alignItems: 'center',
        }}>
          <AlertCircle size={18} style={{ color: '#f59e0b', flexShrink: 0 }} />
          <p style={{ color: '#fbbf24', fontSize: 14 }}>
            <strong>Groq API key not configured.</strong> Add your Groq API key to <code>.env.local</code> for AI-powered analysis. Job search is still working!
          </p>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: 24, alignItems: 'start' }}>
        {/* Sidebar: Profile */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, position: 'sticky', top: 24 }}>
          {/* Level */}
          <div className="glass-card" style={{ padding: '20px 24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
              <Brain size={18} style={{ color: '#818cf8' }} />
              <h3 style={{ fontSize: 15, fontWeight: 700 }}>Resume Analysis</h3>
            </div>
            <div style={{
              padding: '10px 16px', borderRadius: 10, marginBottom: 14,
              background: `${lvlColor}18`, border: `1px solid ${lvlColor}40`,
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            }}>
              <span style={{ fontSize: 13, color: '#94a3b8' }}>Experience Level</span>
              <span style={{ fontWeight: 700, color: lvlColor, fontSize: 14 }}>{analysis.experience_level}</span>
            </div>
            {analysis.education && (
              <div style={{ marginBottom: 14 }}>
                <p style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>Education</p>
                <p style={{ fontSize: 14, color: '#cbd5e1' }}>{analysis.education}</p>
              </div>
            )}
            {analysis.summary && (
              <p style={{ fontSize: 13, color: '#64748b', lineHeight: 1.7 }}>{analysis.summary}</p>
            )}
          </div>

          {/* Skills */}
          {analysis.skills?.length > 0 && (
            <div className="glass-card" style={{ padding: '20px 24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                <Zap size={16} style={{ color: '#818cf8' }} />
                <h3 style={{ fontSize: 15, fontWeight: 700 }}>Top Skills</h3>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {[...analysis.skills, ...analysis.frameworks, ...analysis.languages]
                  .filter(Boolean).slice(0, 15).map((s, i) => (
                    <span key={`${s}-${i}`} className="skill-tag">{s}</span>
                  ))}
              </div>
            </div>
          )}

          {/* Job Roles */}
          {analysis.job_titles?.length > 0 && (
            <div className="glass-card" style={{ padding: '20px 24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                <Briefcase size={16} style={{ color: '#818cf8' }} />
                <h3 style={{ fontSize: 15, fontWeight: 700 }}>Matching Roles</h3>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {analysis.job_titles.map((t, i) => (
                  <div key={t} style={{
                    display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px',
                    borderRadius: 8, background: 'rgba(99,102,241,0.06)',
                  }}>
                    <span style={{
                      width: 22, height: 22, borderRadius: '50%', display: 'flex',
                      alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700,
                      background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', color: 'white',
                    }}>{i + 1}</span>
                    <span style={{ fontSize: 13, color: '#cbd5e1' }}>{t}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Missing Skills */}
          {analysis.missing_skills?.length > 0 && (
            <div className="glass-card" style={{ padding: '20px 24px', borderColor: 'rgba(245,158,11,0.2)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                <Star size={16} style={{ color: '#f59e0b' }} />
                <h3 style={{ fontSize: 15, fontWeight: 700 }}>Skills to Add</h3>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {analysis.missing_skills.slice(0, 8).map(s => (
                  <span key={s} style={{
                    padding: '4px 10px', borderRadius: 20, fontSize: 12, fontWeight: 500,
                    background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.2)', color: '#fbbf24',
                  }}>{s}</span>
                ))}
              </div>
            </div>
          )}

          <button onClick={onReset} style={{
            padding: '12px', borderRadius: 12, background: 'rgba(255,255,255,0.05)',
            border: '1px solid rgba(255,255,255,0.1)', color: '#94a3b8', cursor: 'pointer',
            fontSize: 14, fontWeight: 500, fontFamily: 'Inter, sans-serif',
            transition: 'all 0.2s',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          }}>
            <Upload size={14} /> Upload New Resume
          </button>
        </div>

        {/* Right: Jobs */}
        <div>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h2 style={{ fontSize: 22, fontWeight: 800 }}>
                {filteredJobs.length} <span className="gradient-text">Jobs Found</span>
              </h2>
              <p style={{ fontSize: 13, color: '#64748b', marginTop: 2 }}>Matched to your resume profile</p>
            </div>
            {/* Filter */}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {[
                { value: 'all', label: 'All' },
                { value: 'fulltime', label: 'Full Time' },
                { value: 'internship', label: 'Internship' },
                { value: 'remote', label: '🌐 Remote' },
              ].map(f => (
                <button
                  key={f.value}
                  onClick={() => setFilter(f.value)}
                  style={{
                    padding: '6px 14px', borderRadius: 20, fontSize: 13, fontWeight: 500,
                    background: filter === f.value ? 'linear-gradient(135deg, #6366f1, #8b5cf6)' : 'rgba(255,255,255,0.05)',
                    border: filter === f.value ? 'none' : '1px solid rgba(255,255,255,0.1)',
                    color: filter === f.value ? 'white' : '#94a3b8',
                    cursor: 'pointer', fontFamily: 'Inter, sans-serif', transition: 'all 0.2s',
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* No Jobs */}
          {filteredJobs.length === 0 ? (
            <div className="glass-card" style={{ padding: '60px 40px', textAlign: 'center' }}>
              <div style={{ fontSize: 48, marginBottom: 16 }}>🔍</div>
              <h3 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>No jobs found</h3>
              <p style={{ color: '#64748b' }}>Try a different filter or upload a different resume.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: 16 }}>
              {filteredJobs.map(job => <JobCard key={job.id} job={job} />)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---- Main Page ----
export default function Home() {
  const [step, setStep] = useState<Step>('upload');
  const [analysis, setAnalysis] = useState<ResumeAnalysis | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);

  const handleAnalyzed = (a: ResumeAnalysis, j: Job[]) => {
    setAnalysis(a);
    setJobs(j);
    setStep('results');
  };

  const handleReset = () => {
    setStep('upload');
    setAnalysis(null);
    setJobs([]);
  };

  return (
    <div style={{ minHeight: '100vh', position: 'relative', zIndex: 1 }}>
      {/* Navbar */}
      <nav style={{
        position: 'sticky', top: 0, zIndex: 100, padding: '0 24px',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
        backdropFilter: 'blur(20px)', background: 'rgba(2,8,23,0.8)',
      }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 10,
              background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Sparkles size={18} style={{ color: 'white' }} />
            </div>
            <span style={{ fontWeight: 800, fontSize: 18, fontFamily: 'Outfit, sans-serif' }}>
              AI<span className="gradient-text">JobFinder</span>
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{
              padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600,
              background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.25)', color: '#34d399',
            }}>
              ● Live
            </span>
          </div>
        </div>
      </nav>

      {/* Hero (only on upload step) */}
      {step === 'upload' && (
        <div style={{ textAlign: 'center', padding: '60px 24px 40px' }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            padding: '6px 16px', borderRadius: 20, marginBottom: 24,
            background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.25)',
          }}>
            <Sparkles size={14} style={{ color: '#818cf8' }} />
            <span style={{ fontSize: 13, color: '#a5b4fc', fontWeight: 600 }}>Powered by Groq AI + JSearch</span>
          </div>
          <h1 style={{
            fontSize: 'clamp(36px, 6vw, 62px)', fontWeight: 900, lineHeight: 1.1,
            marginBottom: 20, fontFamily: 'Outfit, sans-serif',
          }}>
            Upload Resume,<br />
            <span className="gradient-text">Find Your Dream Job</span>
          </h1>
          <p style={{
            fontSize: 18, color: '#64748b', maxWidth: 520, margin: '0 auto 40px',
            lineHeight: 1.7,
          }}>
            Our AI reads your resume, understands your skills & experience, and instantly finds the best matching jobs from across the internet.
          </p>

          {/* Stats */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: 32, marginBottom: 48, flexWrap: 'wrap' }}>
            {[
              { value: '50K+', label: 'Jobs Daily' },
              { value: '150+', label: 'Countries' },
              { value: '15s', label: 'Avg Analysis' },
              { value: '98%', label: 'Accuracy' },
            ].map(s => (
              <div key={s.label} style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 28, fontWeight: 900, fontFamily: 'Outfit, sans-serif' }}
                  className="gradient-text">{s.value}</div>
                <div style={{ fontSize: 13, color: '#475569', marginTop: 2 }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div style={{ padding: step === 'results' ? '24px 24px 60px' : '0 24px 60px' }}>
        {step !== 'results' && (
          <StepIndicator current={step === 'analyzing' ? 'analyzing' : 'upload'} />
        )}

        {step === 'upload' && <UploadZone onAnalyzed={handleAnalyzed} />}
        {step === 'results' && analysis && (
          <ResultsPage analysis={analysis} jobs={jobs} onReset={handleReset} />
        )}
      </div>

      {/* How it works (only upload step) */}
      {step === 'upload' && (
        <div style={{ padding: '60px 24px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
          <div style={{ maxWidth: 900, margin: '0 auto', textAlign: 'center' }}>
            <h2 style={{ fontSize: 32, fontWeight: 800, marginBottom: 8, fontFamily: 'Outfit, sans-serif' }}>
              How It <span className="gradient-text">Works</span>
            </h2>
            <p style={{ color: '#64748b', marginBottom: 48 }}>Three simple steps to find your next job</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24 }}>
              {[
                { step: '01', icon: '📄', title: 'Upload Resume', desc: 'Upload your PDF, DOCX, or TXT resume file. Your data stays completely private.' },
                { step: '02', icon: '🤖', title: 'AI Analysis', desc: 'Groq AI extracts your skills, experience level, and the best matching job titles.' },
                { step: '03', icon: '🎯', title: 'Get Matches', desc: 'We search 50,000+ jobs daily and show only the ones that match your exact profile.' },
              ].map(s => (
                <div key={s.step} className="glass-card" style={{ padding: '28px 24px', textAlign: 'center' }}>
                  <div style={{
                    width: 56, height: 56, margin: '0 auto 16px', borderRadius: 16,
                    background: 'linear-gradient(135deg, rgba(99,102,241,0.15), rgba(139,92,246,0.15))',
                    border: '1px solid rgba(99,102,241,0.2)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26,
                  }}>
                    {s.icon}
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#6366f1', marginBottom: 8, letterSpacing: '0.1em' }}>STEP {s.step}</div>
                  <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 8 }}>{s.title}</h3>
                  <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.7 }}>{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
