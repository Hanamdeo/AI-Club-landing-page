'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Terminal as TerminalIcon, X, CornerDownLeft } from 'lucide-react';
import { getUpcomingEvents, getUpcomingDiscussions, getCuratedNews, getAllProjects, getTeamMembers } from '@/lib/contentSelectors';
import { useLiveContent } from '@/components/providers/ContentProvider';
import { audioManager } from '@/utils/audioManager';

const ASCII_BANNER = [
  '    ___     ____     ______ __    __  __  ____  ',
  '   /   |   /  _/    / ____// /   / / / / / __ ) ',
  '  / /| |   / /     / /    / /   / / / / / __  | ',
  ' / ___ | _/ /     / /___ / /___/ /_/ / / /_/ /  ',
  '/_/  |_|/___/     \\____//_____/\\____/ /_____/   ',
].join('\n');

const WELCOME_BANNER = [
  'AICLUB-OS [v2.8.0-signal-v2] (x86_64-cluster)',
  "Type 'help' to inspect available system commands. Press [~] or [ESC] to exit.",
  '----------------------------------------------------------------------',
];

const AVAILABLE_COMMANDS = [
  { cmd: 'help', desc: 'Display list of available terminal commands' },
  { cmd: 'events', desc: 'Display upcoming workshops, hackathons & operations' },
  { cmd: 'gd', desc: 'Display Group Discussions & reading circle schedules' },
  { cmd: 'news', desc: 'Display curated AI Radar breakthroughs & releases' },
  { cmd: 'blog', desc: 'List original student research writeups & essays' },
  { cmd: 'gallery', desc: 'Inspect confirmed event and workshop photo logs' },
  { cmd: 'projects', desc: 'Inspect open-source research projects and repositories' },
  { cmd: 'research', desc: 'Print cognitive tracks and hardware compute cluster specs' },
  { cmd: 'team', desc: 'List core lab leads, researchers, and faculty advisor' },
  { cmd: 'join', desc: 'Navigate directly to recruitment intake portal' },
  { cmd: 'sound', desc: 'Control facility ambience (usage: sound on | sound off)' },
  { cmd: 'clear', desc: 'Clear the terminal output screen buffer' },
  { cmd: 'exit', desc: 'Close interactive CLI terminal window' },
];

/**
 * TerminalCLI
 * Interactive UNIX-style terminal window querying real club data and navigating sections.
 */
export default function TerminalCLI({ isOpen, onClose, onNavigateToSection }) {
  const { getCollection } = useLiveContent();
  const RESEARCH_TRACKS = getCollection('research', []);
  const COMPUTE_SPECS = getCollection('compute', {});
  const CLUB_INFO = getCollection('about', {});
  const [history, setHistory] = useState([
    { type: 'banner', lines: WELCOME_BANNER },
    { type: 'system', text: "System check: BDX-01 & ALL COMPUTE CLUSTERS OPERATIONAL. Ready for input." },
  ]);
  const [inputVal, setInputVal] = useState('');
  const [cmdHistory, setCmdHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  const inputRef = useRef(null);
  const endRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [isOpen]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === '`' || e.key === '~') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleCommand = (raw) => {
    const trimmed = raw.trim();
    if (!trimmed) return;

    audioManager.playBeep(1050, 0.05);
    setCmdHistory((prev) => [...prev, trimmed]);
    setHistoryIndex(-1);

    const parts = trimmed.split(' ');
    const cmd = parts[0].toLowerCase();
    const arg = parts[1]?.toLowerCase();

    const newHistory = [...history, { type: 'input', text: trimmed }];

    switch (cmd) {
      case 'help':
        newHistory.push({
          type: 'help',
          commands: AVAILABLE_COMMANDS,
        });
        break;

      case 'events': {
        const events = getUpcomingEvents();
        newHistory.push({
          type: 'events',
          items: events,
        });
        if (onNavigateToSection && arg === 'go') {
          setTimeout(() => {
            onNavigateToSection('events', 'events');
            onClose();
          }, 400);
        }
        break;
      }

      case 'gd': {
        const gds = getUpcomingDiscussions();
        newHistory.push({
          type: 'gd',
          items: gds,
        });
        if (onNavigateToSection && arg === 'go') {
          setTimeout(() => {
            onNavigateToSection('discussions', 'discussions');
            onClose();
          }, 400);
        }
        break;
      }

      case 'news': {
        const news = getCuratedNews();
        newHistory.push({
          type: 'news',
          items: news,
        });
        if (onNavigateToSection && arg === 'go') {
          setTimeout(() => {
            onNavigateToSection('radar', 'radar');
            onClose();
          }, 400);
        }
        break;
      }

      case 'projects': {
        const projects = getAllProjects();
        newHistory.push({
          type: 'projects',
          items: projects,
        });
        if (onNavigateToSection && arg === 'go') {
          setTimeout(() => {
            onNavigateToSection('projects', 'projects');
            onClose();
          }, 400);
        }
        break;
      }

      case 'blog': {
        const posts = getCollection('blog', []);
        newHistory.push({
          type: 'system',
          text: posts.length
            ? `BLOG POSTS (${posts.length}):\n` + posts.slice(0, 6).map((b) => `  • ${b.title} — ${b.author || 'AI Club'} (${b.publishDate || b.date || ''})`).join('\n')
            : 'No blog posts published yet.',
        });
        break;
      }

      case 'gallery': {
        const photos = getCollection('gallery', []);
        newHistory.push({
          type: 'system',
          text: photos.length
            ? `EVENT GALLERY (${photos.length} archives):\n` + photos.slice(0, 6).map((g) => `  • ${g.title} [${g.category}] (${g.date || ''})`).join('\n')
            : 'No gallery archives yet.',
        });
        break;
      }

      case 'about':
      case 'whoami': {
        newHistory.push({
          type: 'system',
          text: `${CLUB_INFO.name || 'AI Club'} — ${CLUB_INFO.tagline || 'Where Curiosity Meets Intelligence.'}${CLUB_INFO.contactEmail ? `\nContact: ${CLUB_INFO.contactEmail}` : ''}`,
        });
        break;
      }

      case 'research': {
        newHistory.push({
          type: 'research',
          tracks: RESEARCH_TRACKS,
          specs: COMPUTE_SPECS,
        });
        break;
      }

      case 'team': {
        const members = getTeamMembers();
        newHistory.push({
          type: 'team',
          members: members,
        });
        if (onNavigateToSection && arg === 'go') {
          setTimeout(() => {
            onNavigateToSection('team', 'team');
            onClose();
          }, 400);
        }
        break;
      }

      case 'join': {
        newHistory.push({
          type: 'system',
          text: "Navigating to Section 09: Join the Network application gateway...",
        });
        if (onNavigateToSection) {
          setTimeout(() => {
            onNavigateToSection('join-network', 'join');
            onClose();
          }, 500);
        }
        break;
      }

      case 'sound':
        if (arg === 'on') {
          audioManager.setSoundEnabled(true);
          newHistory.push({ type: 'system', text: "Atmospheric server ambience enabled: [ON]" });
        } else if (arg === 'off') {
          audioManager.setSoundEnabled(false);
          newHistory.push({ type: 'system', text: "Atmospheric server ambience muted: [OFF]" });
        } else {
          const state = audioManager.toggleSound();
          newHistory.push({
            type: 'system',
            text: `Facility audio toggled: ${state ? '[ON]' : '[OFF]'}`,
          });
        }
        break;

      case 'clear':
        setHistory([]);
        setInputVal('');
        return;

      case 'exit':
      case 'quit':
        onClose();
        return;

      default:
        newHistory.push({
          type: 'error',
          text: `zsh: command not found: ${cmd}. Type 'help' for available commands.`,
        });
        break;
    }

    setHistory(newHistory);
    setInputVal('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      handleCommand(inputVal);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (cmdHistory.length > 0) {
        const nextIdx = historyIndex + 1;
        if (nextIdx < cmdHistory.length) {
          setHistoryIndex(nextIdx);
          setInputVal(cmdHistory[cmdHistory.length - 1 - nextIdx]);
        }
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex > 0) {
        const nextIdx = historyIndex - 1;
        setHistoryIndex(nextIdx);
        setInputVal(cmdHistory[cmdHistory.length - 1 - nextIdx]);
      } else if (historyIndex === 0) {
        setHistoryIndex(-1);
        setInputVal('');
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const current = inputVal.trim().toLowerCase();
      const match = AVAILABLE_COMMANDS.find((c) => c.cmd.startsWith(current));
      if (match) {
        setInputVal(match.cmd);
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fade-in pointer-events-auto font-mono text-xs text-slate-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl h-[85svh] max-h-[640px] rounded-2xl bg-[#05070B]/98 border border-white/[0.16] shadow-[0_24px_70px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden select-text"
      >
        {/* Terminal Header Bar */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#0A0E15] border-b border-white/[0.12] select-none shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-rose-500/80 cursor-pointer" onClick={onClose} />
              <span className="w-3 h-3 rounded-full bg-amber-500/80 cursor-pointer" onClick={onClose} />
              <span className="w-3 h-3 rounded-full bg-emerald-500/80 cursor-pointer" />
            </div>
            <div className="flex items-center gap-2 ml-2">
              <TerminalIcon className="w-3.5 h-3.5 text-[#FFFFFF]" />
              <span className="text-[11px] font-semibold text-slate-300 tracking-wide font-mono">
                aiclub@mitsgwalior:~
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#FFFFFF] shadow-[0_0_8px_#FFFFFF] animate-pulse" />
            <span className="text-[10px] text-[#FFFFFF] font-bold uppercase hidden sm:inline font-mono">
              CONNECTED
            </span>
            <button
              onClick={onClose}
              className="p-1 rounded text-slate-400 hover:text-white hover:bg-white/10 ml-2"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Terminal Screen Buffer */}
        <div
          onClick={() => inputRef.current?.focus()}
          className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-2.5 bg-[#05070B] text-[11px] leading-relaxed cursor-text custom-scrollbar"
        >
          {history.map((item, idx) => {
            if (item.type === 'banner') {
              return (
                <div key={idx} className="space-y-1.5 select-none text-white">
                  <pre
                    className="m-0 font-bold text-[8.5px] sm:text-[12px] leading-[1.15] overflow-x-auto no-scrollbar text-white"
                    style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace' }}
                  >
                    {ASCII_BANNER}
                  </pre>
                  {item.lines.map((l, i) => (
                    <div
                      key={i}
                      className={`whitespace-pre-wrap text-[11px] ${
                        i === 0 ? 'font-bold text-white' : 'text-[#A7B0C0]'
                      }`}
                      style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace' }}
                    >
                      {l}
                    </div>
                  ))}
                </div>
              );
            }

            if (item.type === 'input') {
              return (
                <div key={idx} className="flex items-center gap-2 text-white">
                  <span className="text-[#FFFFFF] font-bold">aiclub@mits:~$</span>
                  <span className="text-white font-semibold">{item.text}</span>
                </div>
              );
            }

            if (item.type === 'help') {
              return (
                <div key={idx} className="p-2.5 rounded-lg bg-[#08121A] border border-[rgba(255,255,255,0.2)] space-y-1">
                  <div className="text-[#FFFFFF] font-bold mb-1.5">AVAILABLE SYSTEM COMMANDS:</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                    {item.commands.map((c, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <span className="text-[#FFFFFF] font-bold w-20 shrink-0">{c.cmd}</span>
                        <span className="text-slate-400">{c.desc}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            }

            if (item.type === 'events') {
              return (
                <div key={idx} className="p-3 rounded-lg bg-[#08121A] border border-[rgba(255,255,255,0.2)] space-y-2">
                  <div className="text-[#FFFFFF] font-bold">UPCOMING OPERATIONS BOARD:</div>
                  {item.items.map((ev, i) => (
                    <div key={i} className="border-b border-white/10 pb-1.5 last:border-0 last:pb-0">
                      <div className="flex items-center justify-between">
                        <span className="text-white font-bold">{ev.title}</span>
                        <span className="text-[#FFFFFF] text-[10px] font-semibold">{ev.category}</span>
                      </div>
                      <div className="text-slate-400 text-[10px]">{ev.date} • {ev.venue}</div>
                      <div className="text-slate-500 text-[10px]">{ev.description}</div>
                    </div>
                  ))}
                </div>
              );
            }

            if (item.type === 'gd') {
              return (
                <div key={idx} className="p-3 rounded-lg bg-[#08121A] border border-[rgba(255,255,255,0.2)] space-y-2">
                  <div className="text-[#FFFFFF] font-bold">DISCUSSION ROOM TOPICS:</div>
                  {item.items.map((gd, i) => (
                    <div key={i} className="border-b border-white/10 pb-1.5 last:border-0 last:pb-0">
                      <div className="flex items-center justify-between">
                        <span className="text-white font-bold">{gd.topic}</span>
                        <span className="text-[#FFFFFF] text-[10px]">{gd.category}</span>
                      </div>
                      <div className="text-slate-400 text-[10px]">{gd.date} • Moderator: {gd.moderator}</div>
                      <div className="text-slate-500 text-[10px]">{gd.abstract}</div>
                    </div>
                  ))}
                </div>
              );
            }

            if (item.type === 'news') {
              return (
                <div key={idx} className="p-3 rounded-lg bg-[#08121A] border border-[rgba(255,255,255,0.2)] space-y-2">
                  <div className="text-[#FFFFFF] font-bold">AI RADAR DISPATCHES:</div>
                  {item.items.map((n, i) => (
                    <div key={i} className="border-b border-white/10 pb-1.5 last:border-0 last:pb-0">
                      <div className="text-white font-bold">{n.headline}</div>
                      <div className="text-slate-400 text-[10px]">{n.source} • {n.date}</div>
                      <div className="text-slate-500 text-[10px]">{n.summary}</div>
                    </div>
                  ))}
                </div>
              );
            }

            if (item.type === 'projects') {
              return (
                <div key={idx} className="p-3 rounded-lg bg-[#08121A] border border-[rgba(255,255,255,0.2)] space-y-2">
                  <div className="text-[#FFFFFF] font-bold">RESEARCH & OPEN-SOURCE REPOSITORIES:</div>
                  {item.items.map((p, i) => (
                    <div key={i} className="border-b border-white/10 pb-1.5 last:border-0 last:pb-0">
                      <div className="flex items-center justify-between">
                        <span className="text-white font-bold">{p.title}</span>
                        <span className="text-[#FFFFFF] text-[10px] font-semibold">{p.category}</span>
                      </div>
                      <div className="text-slate-400 text-[10px] mt-0.5">{p.description}</div>
                      <div className="text-[#FFFFFF]/70 text-[9px] mt-0.5">Stack: {p.technologies.join(' • ')}</div>
                    </div>
                  ))}
                </div>
              );
            }

            if (item.type === 'research') {
              return (
                <div key={idx} className="p-3 rounded-lg bg-[#08121A] border border-[rgba(255,255,255,0.2)] space-y-2">
                  <div className="text-[#FFFFFF] font-bold">COMPUTE ARCHITECTURE & TRACKS:</div>
                  <div className="text-slate-300 text-[10px]">
                    Accelerators: {item.specs.accelerators}
                  </div>
                  <div className="text-slate-300 text-[10px]">
                    Host: {item.specs.hostProcessors}
                  </div>
                  <div className="text-slate-300 text-[10px]">
                    Interconnect: {item.specs.interconnect}
                  </div>
                </div>
              );
            }

            if (item.type === 'team') {
              return (
                <div key={idx} className="p-3 rounded-lg bg-[#08121A] border border-[rgba(255,255,255,0.2)] space-y-2">
                  <div className="text-[#FFFFFF] font-bold">CORE RESEARCHERS & LEADS:</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {item.members.map((m, i) => (
                      <div key={i} className="p-2 rounded bg-[#050C12] border border-[rgba(255,255,255,0.15)]">
                        <div className="text-white font-bold">{m.name}</div>
                        <div className="text-[#FFFFFF] text-[10px]">{m.role}</div>
                        <div className="text-slate-400 text-[9px]">{m.domain}</div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            }

            if (item.type === 'error') {
              return (
                <div key={idx} className="text-rose-400">
                  {item.text}
                </div>
              );
            }

            return (
              <div
                key={idx}
                className="text-slate-300 whitespace-pre-wrap"
                style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace' }}
              >
                {item.text}
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        {/* Input Bar */}
        <div className="flex items-center gap-2 px-4 py-3 bg-[#08121A] border-t border-[rgba(255,255,255,0.2)] shrink-0">
          <span className="text-[#FFFFFF] font-bold text-xs select-none">aiclub@facility:~$</span>
          <input
            ref={inputRef}
            type="text"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type 'help' or command (e.g. 'events', 'gd', 'news', 'join')..."
            className="flex-1 bg-transparent text-white outline-none border-none font-mono text-xs placeholder:text-slate-500 caret-[#FFFFFF]"
            autoFocus
            spellCheck={false}
          />
          <button
            onClick={() => handleCommand(inputVal)}
            className="p-1.5 rounded-lg bg-[rgba(255,255,255,0.15)] hover:bg-[#FFFFFF] text-[#FFFFFF] hover:text-[#050C12] transition-colors cursor-pointer"
          >
            <CornerDownLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
