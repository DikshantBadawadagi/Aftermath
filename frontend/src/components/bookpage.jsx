"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  BookOpen, ChevronLeft, ChevronRight, Bookmark, BookMarked,
  Highlighter, Search, Settings, X, Send, RotateCcw, Download,
  ArrowLeft, Clock, Minus, Plus, StickyNote, Sparkles,
  CheckCircle, PanelLeftClose, PanelLeft, PanelRightClose, PanelRight, Loader2,
} from "lucide-react";

// ─── Constants ─────────────────────────────────────────────────────────────────

const FONT_FAMILIES = [
  { label: "Serif",    value: "'Georgia', serif" },
  { label: "Sans",     value: "'Inter', sans-serif" },
  { label: "Mono",     value: "'JetBrains Mono', monospace" },
  { label: "Literary", value: "'Palatino Linotype', serif" },
];

const THEMES = {
  light:  { bg:"bg-white",      text:"text-gray-900",  surface:"bg-gray-50",   border:"border-gray-200",  sidebar:"bg-white border-gray-200",       reader:"#ffffff", readerText:"#1a1a1a", name:"Light"  },
  sepia:  { bg:"bg-amber-50",   text:"text-amber-900", surface:"bg-amber-100", border:"border-amber-200", sidebar:"bg-amber-50 border-amber-200",    reader:"#fdf6e3", readerText:"#5c4a1e", name:"Sepia"  },
  dark:   { bg:"bg-slate-900",  text:"text-slate-100", surface:"bg-slate-800", border:"border-slate-700", sidebar:"bg-slate-900 border-slate-700",   reader:"#0f172a", readerText:"#e2e8f0", name:"Dark"   },
  amoled: { bg:"bg-black",      text:"text-gray-100",  surface:"bg-gray-950",  border:"border-gray-800",  sidebar:"bg-black border-gray-800",        reader:"#000000", readerText:"#f0f0f0", name:"AMOLED" },
};

const HIGHLIGHT_COLORS = [
  { name: "yellow", bg: "bg-yellow-200", rgba: "rgba(253,224,71,0.55)" },
  { name: "green",  bg: "bg-green-200",  rgba: "rgba(134,239,172,0.55)" },
  { name: "blue",   bg: "bg-blue-200",   rgba: "rgba(147,197,253,0.55)" },
  { name: "pink",   bg: "bg-pink-200",   rgba: "rgba(249,168,212,0.55)" },
];

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

// ─── Helpers ───────────────────────────────────────────────────────────────────

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Build the rendered HTML for one chapter, injecting:
 *  1. Persistent highlights
 *  2. Active selection colour (FIX 1 – stays visible while popup is open)
 *  3. Search term highlight (FIX 4 – orange background)
 *  4. Note icons with CSS tooltip (FIX 5)
 */
function buildHtml({ rawText, highlights, chapterIndex, activeSelectionText, searchTerm, notes, lineHeight }) {
  let text = rawText;

  // 1. Saved highlights
  highlights.filter(h => h.chapter === chapterIndex).forEach(h => {
    const color = HIGHLIGHT_COLORS.find(c => c.name === h.color)?.rgba ?? HIGHLIGHT_COLORS[0].rgba;
    text = text.replace(
      new RegExp(`(${escapeRe(h.text)})`, "g"),
      `<mark style="background:${color};border-radius:2px;padding:1px 0">$1</mark>`
    );
  });

  // 2. Active selection (purple tint) – FIX 1
  if (activeSelectionText?.trim().length > 2) {
    text = text.replace(
      new RegExp(`(${escapeRe(activeSelectionText.trim())})`, "g"),
      `<mark class="active-sel" style="background:rgba(168,85,247,0.28);border-radius:2px;padding:1px 0">$1</mark>`
    );
  }

  // 3. Search term – FIX 4
  if (searchTerm?.trim().length > 1) {
    text = text.replace(
      new RegExp(`(${escapeRe(searchTerm.trim())})`, "gi"),
      `<mark class="srch" style="background:rgba(251,146,60,0.65);border-radius:2px;padding:1px 2px;outline:2px solid rgba(234,88,12,0.45)">$1</mark>`
    );
  }

  // 4. Note icons – FIX 5
  notes.filter(n => n.chapter === chapterIndex && n.text).forEach(n => {
    const tip = (n.note || "(no note)").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    const icon = `<span class="note-pin" data-tip="${tip}"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#a855f7" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg></span>`;
    text = text.replace(new RegExp(`(${escapeRe(n.text)})`, "g"), `$1${icon}`);
  });

  // Wrap in paragraphs
  return text
    .split("\n")
    .map(p => p.trim())
    .filter(p => p.length > 0)
    .map(p => `<p style="margin-bottom:${lineHeight}em">${p}</p>`)
    .join("");
}

// ─── Markdown renderer ────────────────────────────────────────────────────────

function mdToHtml(md) {
  const inline = (s) =>
    s
      .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
      .replace(/\*\*(.+?)\*\*/g,  '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g,      '<em>$1</em>')
      .replace(/`(.+?)`/g,        '<code style="background:rgba(139,92,246,0.15);color:#a78bfa;padding:1px 5px;border-radius:3px;font-size:0.82em;font-family:monospace">$1</code>');

  const lines = md.split('\n');
  const out   = [];
  let   i     = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.startsWith('```')) {
      const lang  = line.slice(3).trim();
      const code  = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) { code.push(lines[i]); i++; }
      out.push(`<pre style="background:#0f172a;color:#86efac;font-size:0.78em;padding:8px 10px;border-radius:8px;overflow-x:auto;margin:6px 0;white-space:pre-wrap">${code.join('\n')}</pre>`);
    }
    // Headings
    else if (line.startsWith('### ')) out.push(`<p style="font-weight:700;font-size:0.82em;margin:8px 0 2px;opacity:0.7;text-transform:uppercase;letter-spacing:.04em">${inline(line.slice(4))}</p>`);
    else if (line.startsWith('## '))  out.push(`<p style="font-weight:700;font-size:0.9em;margin:8px 0 3px">${inline(line.slice(3))}</p>`);
    else if (line.startsWith('# '))   out.push(`<p style="font-weight:700;font-size:1em;margin:8px 0 4px">${inline(line.slice(2))}</p>`);
    // Bullet list
    else if (/^[-*] /.test(line))     out.push(`<div style="display:flex;gap:8px;margin:2px 0"><span style="opacity:0.5;flex-shrink:0">•</span><span>${inline(line.slice(2))}</span></div>`);
    // Numbered list
    else if (/^\d+\. /.test(line)) {
      const num = line.match(/^(\d+)\./)[1];
      out.push(`<div style="display:flex;gap:8px;margin:3px 0"><span style="font-weight:700;min-width:16px;flex-shrink:0">${num}.</span><span>${inline(line.replace(/^\d+\. /, ''))}</span></div>`);
    }
    // Blockquote
    else if (line.startsWith('> '))   out.push(`<div style="border-left:3px solid #a855f7;padding-left:8px;opacity:0.8;margin:4px 0;font-style:italic">${inline(line.slice(2))}</div>`);
    // Horizontal rule
    else if (/^---+$/.test(line.trim())) out.push('<hr style="border:none;border-top:1px solid rgba(255,255,255,0.1);margin:8px 0"/>');
    // Blank line
    else if (line.trim() === '')      out.push('<div style="height:5px"></div>');
    // Plain text
    else                              out.push(`<span style="display:block;line-height:1.65;margin:1px 0">${inline(line)}</span>`);

    i++;
  }

  return out.join('');
}

// ─── Component ─────────────────────────────────────────────────────────────────

export default function BookReaderPage() {
  const searchParams = useSearchParams();
  const router       = useRouter();
  const bookId       = searchParams.get("bookId");

  const [book,     setBook]     = useState(null);
  const [chapters, setChapters] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [contentLoading, setContentLoading] = useState(true);
  const [error,    setError]    = useState(null);

  const [currentChapter, setCurrentChapter] = useState(0);
  const [readProgress,   setReadProgress]   = useState({});
  const [totalProgress,  setTotalProgress]  = useState(0);
  const [scrollMode,     setScrollMode]     = useState(false);

  const [theme,        setTheme]        = useState("light");
  const [fontSize,     setFontSize]     = useState(18);
  const [fontFamily,   setFontFamily]   = useState(FONT_FAMILIES[0].value);
  const [lineHeight,   setLineHeight]   = useState(1.8);
  const [readingWidth, setReadingWidth] = useState("medium");

  const [leftOpen,      setLeftOpen]      = useState(true);
  const [rightOpen,     setRightOpen]     = useState(true);
  const [settingsOpen,  setSettingsOpen]  = useState(false);
  const [searchOpen,    setSearchOpen]    = useState(false);
  const [searchQuery,   setSearchQuery]   = useState("");
  const [searchTerm,    setSearchTerm]    = useState("");   // applied to HTML
  const [searchResults, setSearchResults] = useState([]);

  const [selection,          setSelection]          = useState(null);
  const [popupOpen,          setPopupOpen]          = useState(false);
  const [activeSelectionText,setActiveSelectionText]= useState("");  // FIX 1

  const [highlights, setHighlights] = useState([]);
  const [bookmarks,  setBookmarks]  = useState([]);
  const [notes,      setNotes]      = useState([]);

  const [chatMessages, setChatMessages] = useState([
    { role: "ai", content: "Hi! Ask me anything about this book, or select text to explain a passage." },
  ]);
  const [chatInput,     setChatInput]     = useState("");
  const [aiLoading,     setAiLoading]     = useState(false);
  const [activeRightTab,setActiveRightTab]= useState("ai");

  const [timerActive,  setTimerActive]  = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);

  const readerRef   = useRef(null);
  const chatEndRef  = useRef(null);
  const popupRef    = useRef(null);
  const timerRef    = useRef(null);

  // ── LocalStorage bootstrap (after mount) ────────────────────────────────────
  useEffect(() => {
    if (!bookId) return;
    try { setHighlights(JSON.parse(localStorage.getItem(`hl_${bookId}`)  || "[]")); } catch {}
    try { setBookmarks (JSON.parse(localStorage.getItem(`bm_${bookId}`)  || "[]")); } catch {}
    try { setNotes     (JSON.parse(localStorage.getItem(`nt_${bookId}`)  || "[]")); } catch {}
    try { const p = JSON.parse(localStorage.getItem(`pos_${bookId}`) || "{}"); if (p.ch) setCurrentChapter(p.ch); } catch {}
  }, [bookId]);

  // ── Persist ─────────────────────────────────────────────────────────────────
  useEffect(() => { if (bookId) localStorage.setItem(`hl_${bookId}`,  JSON.stringify(highlights)); }, [highlights, bookId]);
  useEffect(() => { if (bookId) localStorage.setItem(`bm_${bookId}`,  JSON.stringify(bookmarks));  }, [bookmarks,  bookId]);
  useEffect(() => { if (bookId) localStorage.setItem(`nt_${bookId}`,  JSON.stringify(notes));      }, [notes,      bookId]);

  // ── Fetch ────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!bookId) return;
    (async () => {
      setLoading(true);
      setContentLoading(true);
      try {
        const [bRes, cRes] = await Promise.all([
          fetch(`${API_BASE}/api/books/${bookId}`),
          fetch(`${API_BASE}/api/books/${bookId}/content`),
        ]);
        if (!bRes.ok) throw new Error("Book not found");
        setBook(await bRes.json());
        if (cRes.ok) {
          const d = await cRes.json();
          setChapters(d.chapters || []);
        } else {
          setChapters([]);
        }
      } catch (e) { setError(e.message); }
      finally     {
        setLoading(false);
        setContentLoading(false);
      }
    })();
  }, [bookId]);

  // ── Timer ────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (timerActive) { timerRef.current = setInterval(() => setTimerSeconds(s => s + 1), 1000); }
    else             { clearInterval(timerRef.current); }
    return () => clearInterval(timerRef.current);
  }, [timerActive]);

  const fmtTimer = (s) => [Math.floor(s/3600), Math.floor((s%3600)/60), s%60].map(v => String(v).padStart(2,"0")).join(":");

  // ── Navigation ───────────────────────────────────────────────────────────────
  const goToChapter = useCallback((idx) => {
    setCurrentChapter(idx);
    localStorage.setItem(`pos_${bookId}`, JSON.stringify({ ch: idx }));
    if (readerRef.current) readerRef.current.scrollTop = 0;  // FIX 2: scroll ONLY reader
    setReadProgress(prev => {
      const next = { ...prev, [idx]: true };
      setTotalProgress(chapters.length ? Math.round(Object.keys(next).length / chapters.length * 100) : 0);
      return next;
    });
    setSearchTerm("");  // clear search highlight on chapter jump
  }, [bookId, chapters.length]);

  const prevChapter = () => currentChapter > 0               && goToChapter(currentChapter - 1);
  const nextChapter = () => currentChapter < chapters.length - 1 && goToChapter(currentChapter + 1);

  useEffect(() => {
    const h = (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") nextChapter();
      if (e.key === "ArrowLeft"  || e.key === "ArrowUp")   prevChapter();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  // ── Text selection ────────────────────────────────────────────────────────────
  const handleMouseUp = (e) => {
    if (popupRef.current?.contains(e.target)) return;  // click inside popup → ignore
    const sel = window.getSelection();
    if (!sel || sel.toString().trim().length < 3) {
      dismissPopup(); return;
    }
    const text  = sel.toString().trim();
    const range = sel.getRangeAt(0);
    const rect  = range.getBoundingClientRect();
    setSelection({ text, x: rect.left + rect.width / 2, y: rect.top });
    setActiveSelectionText(text);   // FIX 1: inject purple tint
    setPopupOpen(true);
  };

  const dismissPopup = () => {
    setPopupOpen(false);
    setSelection(null);
    setActiveSelectionText("");   // FIX 1: remove tint
    window.getSelection()?.removeAllRanges();
  };

  // ── Highlight ────────────────────────────────────────────────────────────────
  const addHighlight = (color) => {
    if (!selection) return;
    setHighlights(p => [...p, { id: Date.now(), text: selection.text, color, chapter: currentChapter, timestamp: new Date().toISOString() }]);
    dismissPopup();
  };

  // ── AI explain ───────────────────────────────────────────────────────────────
  const explainSelection = async () => {
    if (!selection) return;
    const text = selection.text;
    // FIX 3: switch tab instantly, NO smooth scroll animation
    setActiveRightTab("ai");
    setRightOpen(true);
    dismissPopup();

    // Let React flush the tab switch THEN append message (no laggy jump)
    setTimeout(() => {
      setChatMessages(p => [...p, { role: "user", content: `Explain: "${text.slice(0,120)}${text.length>120?"…":""}"` }]);
    }, 0);

    setAiLoading(true);
    try {
      const res  = await fetch(`${API_BASE}/api/chat/explain`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ book_id: bookId, selected_text: text }),
      });
      const data = await res.json();
      setChatMessages(p => [...p, { role: "ai", content: data.answer || "Couldn't explain that passage." }]);
    } catch {
      setChatMessages(p => [...p, { role: "ai", content: "Connection error. Please try again." }]);
    } finally { setAiLoading(false); }
  };

  // ── Note ─────────────────────────────────────────────────────────────────────
  const addNote = () => {
    if (!selection) return;
    setNotes(p => [...p, {
      id: Date.now(), text: selection.text, note: "", chapter: currentChapter,
      chapterTitle: chapters[currentChapter]?.title || `Chapter ${currentChapter + 1}`,
      timestamp: new Date().toISOString(),
    }]);
    setActiveRightTab("notes");
    setRightOpen(true);
    dismissPopup();
  };

  // ── Bookmark ─────────────────────────────────────────────────────────────────
  const toggleBookmark = () => {
    const idx = bookmarks.findIndex(b => b.chapter === currentChapter);
    if (idx >= 0) setBookmarks(p => p.filter((_, i) => i !== idx));
    else setBookmarks(p => [...p, {
      id: Date.now(), chapter: currentChapter,
      chapterTitle: chapters[currentChapter]?.title || `Chapter ${currentChapter + 1}`,
      timestamp: new Date().toISOString(),
    }]);
  };
  const isBookmarked = bookmarks.some(b => b.chapter === currentChapter);

  // ── AI chat ───────────────────────────────────────────────────────────────────
  const sendMessage = async () => {
    if (!chatInput.trim() || aiLoading) return;
    const msg = chatInput.trim();
    setChatInput("");
    setChatMessages(p => [...p, { role: "user", content: msg }]);
    setAiLoading(true);
    try {
      const res  = await fetch(`${API_BASE}/api/chat`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ book_id: bookId, question: msg, stream: false }),
      });
      const data = await res.json();
      setChatMessages(p => [...p, { role: "ai", content: data.answer || "No answer found.", sources: data.sources }]);
    } catch {
      setChatMessages(p => [...p, { role: "ai", content: "Connection error." }]);
    } finally { setAiLoading(false); }
  };

  // FIX 3: scroll chat end instantly when new messages arrive
  useEffect(() => {
    if (activeRightTab === "ai" && chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: "instant" });
    }
  }, [chatMessages, aiLoading]);

  // ── Search ────────────────────────────────────────────────────────────────────
  const doSearch = () => {
    if (!searchQuery.trim()) return;
    const term    = searchQuery.trim();
    setSearchTerm(term);          // FIX 4: applied to rendered HTML
    const results = [];
    chapters.forEach((ch, idx) => {
      const text  = ch.content || "";
      const regex = new RegExp(escapeRe(term), "gi");
      let match;
      while ((match = regex.exec(text)) !== null) {
        const s = Math.max(0, match.index - 60);
        const e = Math.min(text.length, match.index + term.length + 60);
        results.push({ chapter: idx, chapterTitle: ch.title, excerpt: `…${text.slice(s, e)}…` });
        if (results.length >= 20) break;
      }
      if (results.length >= 20) return;
    });
    setSearchResults(results);
  };

  const clearSearch = () => { setSearchOpen(false); setSearchResults([]); setSearchQuery(""); setSearchTerm(""); };

  // ── Download notes ────────────────────────────────────────────────────────────
  const downloadNotes = () => {
    const md   = notes.map(n => `## [${n.chapterTitle}]\n> ${n.text}\n\n${n.note || "(no note)"}\n\n---\n`).join("\n");
    const blob = new Blob([`# Notes – ${book?.title}\n\n${md}`], { type: "text/markdown" });
    const a    = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `${book?.title || "book"}-notes.md`; a.click();
  };

  // ── Computed ─────────────────────────────────────────────────────────────────
  const widthClass       = { narrow: "max-w-xl", medium: "max-w-2xl", wide: "max-w-4xl" }[readingWidth];
  const t                = THEMES[theme];
  const wordCount        = chapters[currentChapter]?.content?.split(/\s+/).length || 0;
  const readTimeMins     = Math.ceil(wordCount / 250);
  const chapterHtml      = chapters[currentChapter]
    ? buildHtml({ rawText: chapters[currentChapter].content || "", highlights, chapterIndex: currentChapter, activeSelectionText, searchTerm, notes, lineHeight })
    : "";

  // ─── Loading / Error ──────────────────────────────────────────────────────────

  if (loading) return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          <div className="w-16 h-16 rounded-full border-4 border-purple-500/30 border-t-purple-500 animate-spin" />
          <BookOpen className="absolute inset-0 m-auto h-6 w-6 text-purple-400" />
        </div>
        <p className="text-slate-400 text-sm">Loading your book…</p>
      </div>
    </div>
  );

  if (error) return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center">
      <div className="text-center">
        <BookOpen className="h-12 w-12 text-red-400 mx-auto mb-4" />
        <h2 className="text-white text-xl font-semibold mb-2">Book not found</h2>
        <p className="text-slate-400 mb-4">{error}</p>
        <Button onClick={() => router.push("/library")} className="bg-purple-600 hover:bg-purple-700">
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Library
        </Button>
      </div>
    </div>
  );

  // ─── Render ───────────────────────────────────────────────────────────────────

  return (
    // FIX 2: h-screen + overflow-hidden on the root – NO page-level scroll
    <div className={`h-screen flex flex-col overflow-hidden ${t.bg} ${t.text} transition-colors duration-300`}>

      {/* Global styles for note pins, search highlights */}
      <style>{`
        /* FIX 5 – note pin tooltip */
        .note-pin{position:relative;display:inline-block;margin-left:3px;cursor:pointer;vertical-align:middle}
        .note-pin::after{
          content:attr(data-tip);display:none;position:absolute;bottom:130%;left:50%;
          transform:translateX(-50%);background:#1e1b4b;color:#e0e7ff;font-size:11px;
          line-height:1.5;padding:6px 10px;border-radius:8px;white-space:pre-wrap;
          min-width:160px;max-width:260px;box-shadow:0 4px 20px rgba(0,0,0,.35);
          z-index:9999;pointer-events:none;word-break:break-word;
        }
        .note-pin:hover::after{display:block}
        .note-pin::before{
          content:'';display:none;position:absolute;bottom:calc(130% - 5px);left:50%;
          transform:translateX(-50%);border:5px solid transparent;
          border-top-color:#1e1b4b;z-index:9999;pointer-events:none;
        }
        .note-pin:hover::before{display:block}

        /* FIX 4 – search highlight pulse */
        .srch:first-of-type{animation:srchPulse .8s ease-out}
        @keyframes srchPulse{0%{outline-color:rgba(234,88,12,.9)}100%{outline-color:rgba(234,88,12,.45)}}

        /* Hide scrollbar in AI chat (webkit) */
        .chat-scroll::-webkit-scrollbar{display:none}
      `}</style>

      {/* ── Navbar ── */}
      <header className={`shrink-0 border-b ${t.border} ${t.surface} h-14 flex items-center px-4 gap-3 z-50`}>
        <Button variant="ghost" size="icon" onClick={() => router.push("/library")} className="shrink-0">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex items-center gap-2 mr-2">
          <BookOpen className="h-5 w-5 text-purple-500" />
          <span className="text-sm font-bold bg-clip-text text-transparent bg-gradient-to-r from-purple-500 to-blue-500 hidden sm:block">Vision Reader</span>
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-sm font-semibold truncate">{book?.title}</h1>
          <p className="text-xs text-gray-500 truncate">{book?.authors?.map(a => a.name).join(", ")}</p>
        </div>
        {/* progress */}
        <div className="hidden md:flex items-center gap-2 text-xs text-gray-500">
          <div className="w-24 h-1.5 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-purple-500 to-blue-500 transition-all duration-500" style={{ width: `${totalProgress}%` }} />
          </div>
          <span>{totalProgress}%</span>
        </div>
        {/* action icons */}
        <div className="flex items-center gap-1 shrink-0">
          <div className={`hidden sm:flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-mono ${timerActive ? "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300" : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400"}`}>
            <Clock className="h-3 w-3" />
            {fmtTimer(timerSeconds)}
            <button onClick={() => setTimerActive(!timerActive)} className="ml-1 opacity-70 hover:opacity-100">
              {timerActive ? <Minus className="h-2.5 w-2.5" /> : <Plus className="h-2.5 w-2.5" />}
            </button>
          </div>
          <Button variant="ghost" size="icon" onClick={() => setSearchOpen(v => !v)}><Search className="h-4 w-4" /></Button>
          <Button variant="ghost" size="icon" onClick={toggleBookmark} className={isBookmarked ? "text-amber-500" : ""}>
            {isBookmarked ? <BookMarked className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setSettingsOpen(v => !v)}><Settings className="h-4 w-4" /></Button>
          <Button variant="ghost" size="icon" onClick={() => setLeftOpen(v => !v)}  className="hidden lg:flex">
            {leftOpen  ? <PanelLeftClose  className="h-4 w-4" /> : <PanelLeft  className="h-4 w-4" />}
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setRightOpen(v => !v)} className="hidden lg:flex">
            {rightOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRight className="h-4 w-4" />}
          </Button>
        </div>
      </header>

      {/* ── Search bar ── */}
      {searchOpen && (
        <div className={`shrink-0 border-b ${t.border} ${t.surface} px-4 py-2 flex gap-2`}>
          <Input
            autoFocus placeholder="Search in book…"
            value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            onKeyDown={e => e.key === "Enter" && doSearch()}
            className="flex-1 h-8 text-sm"
          />
          <Button size="sm" onClick={doSearch} className="bg-purple-600 hover:bg-purple-700 h-8">
            <Search className="h-3.5 w-3.5 mr-1" /> Search
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={clearSearch}><X className="h-4 w-4" /></Button>
        </div>
      )}

      {/* ── Search results chips ── */}
      {searchResults.length > 0 && (
        <div className={`shrink-0 border-b ${t.border} ${t.surface} px-4 py-2`}>
          <p className="text-xs text-gray-500 mb-1.5">
            {searchResults.length} results for <span className="font-semibold text-orange-500">"{searchTerm}"</span>
          </p>
          <div className="flex gap-2 flex-wrap">
            {searchResults.slice(0, 10).map((r, i) => (
              <button key={i} onClick={() => goToChapter(r.chapter)}
                className="text-xs px-2 py-1 rounded border border-orange-300 text-orange-700 dark:border-orange-700 dark:text-orange-300 hover:bg-orange-50 dark:hover:bg-orange-900/20">
                {r.chapterTitle}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Settings ── */}
      {settingsOpen && (
        <div className={`shrink-0 border-b ${t.border} ${t.surface} px-6 py-4`}>
          <div className="max-w-4xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">Theme</p>
              <div className="flex gap-1.5">
                {Object.entries(THEMES).map(([k, v]) => (
                  <button key={k} onClick={() => setTheme(k)}
                    className={`w-7 h-7 rounded-full border-2 transition-all ${theme === k ? "border-purple-500 scale-110" : "border-transparent"}`}
                    style={{ background: v.reader }} title={v.name} />
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">Size: {fontSize}px</p>
              <div className="flex items-center gap-2">
                <button onClick={() => setFontSize(s => Math.max(12, s-1))} className="p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700"><Minus className="h-3 w-3"/></button>
                <div className="flex-1 h-1.5 rounded-full bg-gray-200 dark:bg-gray-700">
                  <div className="h-full bg-purple-500 rounded-full" style={{ width:`${((fontSize-12)/20)*100}%` }}/>
                </div>
                <button onClick={() => setFontSize(s => Math.min(32, s+1))} className="p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700"><Plus className="h-3 w-3"/></button>
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">Font</p>
              <div className="flex gap-1.5 flex-wrap">
                {FONT_FAMILIES.map(f => (
                  <button key={f.value} onClick={() => setFontFamily(f.value)} style={{ fontFamily: f.value }}
                    className={`px-2 py-0.5 text-xs rounded border transition-all ${fontFamily===f.value ? "border-purple-500 bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300":"border-gray-200 dark:border-gray-700"}`}>
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">Width</p>
              <div className="flex gap-1.5">
                {["narrow","medium","wide"].map(w => (
                  <button key={w} onClick={() => setReadingWidth(w)}
                    className={`px-2 py-0.5 text-xs rounded border capitalize transition-all ${readingWidth===w ? "border-purple-500 bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300":"border-gray-200 dark:border-gray-700"}`}>
                    {w}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Main 3-col body – flex-1 overflow-hidden so nothing outside readerRef scrolls ── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── Left sidebar ── */}
        {leftOpen && (
          <aside className={`hidden lg:flex flex-col w-64 shrink-0 border-r ${t.border} ${t.sidebar} overflow-hidden`}>
            <div className={`shrink-0 px-4 py-3 border-b ${t.border}`}>
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">Contents</p>
              <p className="text-xs text-gray-400 mt-0.5">{chapters.length} chapters</p>
            </div>
            {/* FIX 2: sidebar gets its own scroll */}
            <div className="flex-1 overflow-y-auto py-2">
              {chapters.map((ch, i) => (
                <button key={i} onClick={() => goToChapter(i)}
                  className={`w-full text-left px-4 py-2.5 text-sm flex items-center gap-2 transition-colors hover:bg-purple-50 dark:hover:bg-purple-900/20 ${currentChapter===i ? "bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border-r-2 border-purple-500":""}`}>
                  <span className={`w-5 h-5 rounded-full shrink-0 flex items-center justify-center text-xs ${readProgress[i] ? "bg-purple-500 text-white":"bg-gray-200 dark:bg-gray-700 text-gray-500"}`}>
                    {readProgress[i] ? <CheckCircle className="h-3 w-3"/> : i+1}
                  </span>
                  <span className="truncate">{ch.title || `Chapter ${i+1}`}</span>
                </button>
              ))}
            </div>
            <div className={`shrink-0 p-4 border-t ${t.border}`}>
              {book?.cover_url && (
                <img src={book.cover_url} alt={book.title} className="w-full rounded-lg mb-3 shadow-md" onError={e=>e.target.style.display="none"}/>
              )}
              <div className="flex flex-wrap gap-1">
                {book?.subjects?.slice(0,3).map((s,i) => (
                  <Badge key={i} variant="outline" className="text-xs border-purple-200 text-purple-600 dark:border-purple-800 dark:text-purple-400">
                    {s.split("--")[0].trim()}
                  </Badge>
                ))}
              </div>
            </div>
          </aside>
        )}

        {/* ── Center reader ── */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* Chapter sub-header */}
          <div className={`shrink-0 px-6 py-2.5 border-b ${t.border} flex items-center justify-between`} style={{ background: THEMES[theme].reader }}>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={prevChapter} disabled={currentChapter===0}><ChevronLeft className="h-4 w-4"/></Button>
              <div>
                <p className="text-xs text-gray-500">Chapter {currentChapter+1} of {chapters.length}</p>
                <p className="text-sm font-semibold truncate max-w-sm" style={{ color: THEMES[theme].readerText }}>
                  {chapters[currentChapter]?.title || `Chapter ${currentChapter+1}`}
                </p>
              </div>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={nextChapter} disabled={currentChapter===chapters.length-1}><ChevronRight className="h-4 w-4"/></Button>
            </div>
            <div className="flex items-center gap-3 text-xs text-gray-500">
              <span className="flex items-center gap-1"><Clock className="h-3 w-3"/>~{readTimeMins} min</span>
              <span>{wordCount.toLocaleString()} words</span>
              <div className="flex items-center gap-1.5">
                <span>Scroll</span>
                <Switch checked={scrollMode} onCheckedChange={setScrollMode} className="h-4 w-8 data-[state=checked]:bg-purple-500"/>
              </div>
            </div>
          </div>

          {/* Progress line */}
          <div className="h-0.5 w-full shrink-0 bg-gray-100 dark:bg-gray-800">
            <div className="h-full bg-gradient-to-r from-purple-500 to-blue-500 transition-all duration-300"
              style={{ width:`${((currentChapter+1)/Math.max(chapters.length,1))*100}%` }}/>
          </div>

          {/* FIX 2: THE ONLY SCROLLING ELEMENT for the book text */}
          <div
            ref={readerRef}
            className="flex-1 overflow-y-auto"
            onMouseUp={handleMouseUp}
            style={{ background: THEMES[theme].reader }}
          >
            <div className={`mx-auto ${widthClass} px-6 py-10`}>
              {chapters.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64">
                  {contentLoading ? (
                    <>
                      <Loader2 className="h-8 w-8 animate-spin text-purple-400 mb-4"/>
                      <p style={{ color: THEMES[theme].readerText, opacity:.5 }}>Loading content…</p>
                    </>
                  ) : (
                    <p style={{ color: THEMES[theme].readerText, opacity:.6 }}>Content unavailable for this book.</p>
                  )}
                </div>
              ) : (
                <div
                  className="prose max-w-none"
                  style={{ fontSize:`${fontSize}px`, fontFamily, lineHeight, color: THEMES[theme].readerText }}
                  dangerouslySetInnerHTML={{ __html: chapterHtml }}
                />
              )}
            </div>
          </div>

          {/* Bottom nav */}
          <div className={`shrink-0 border-t ${t.border} px-6 py-3 flex items-center justify-between`} style={{ background: THEMES[theme].reader }}>
            <Button variant="outline" size="sm" onClick={prevChapter} disabled={currentChapter===0} className="gap-1.5">
              <ChevronLeft className="h-4 w-4"/>Previous
            </Button>
            <div className="flex items-center gap-2">
              {chapters.slice(Math.max(0,currentChapter-2), currentChapter+3).map((_,ri) => {
                const ai = Math.max(0,currentChapter-2)+ri;
                return <button key={ai} onClick={()=>goToChapter(ai)}
                  className={`w-2 h-2 rounded-full transition-all ${ai===currentChapter?"bg-purple-500 scale-150":"bg-gray-300 dark:bg-gray-600 hover:bg-purple-300"}`}/>;
              })}
            </div>
            <Button variant="outline" size="sm" onClick={nextChapter} disabled={currentChapter===chapters.length-1} className="gap-1.5">
              Next<ChevronRight className="h-4 w-4"/>
            </Button>
          </div>
        </main>

        {/* ── Right sidebar ── */}
        {rightOpen && (
          <aside className={`hidden lg:flex flex-col w-80 shrink-0 border-l ${t.border} ${t.sidebar} overflow-hidden`}>
            {/* Tabs */}
            <div className={`shrink-0 flex border-b ${t.border}`}>
              {[
                { id:"ai",         icon:<Sparkles    className="h-3.5 w-3.5"/>, label:"AI"         },
                { id:"notes",      icon:<StickyNote  className="h-3.5 w-3.5"/>, label:"Notes"      },
                { id:"bookmarks",  icon:<Bookmark    className="h-3.5 w-3.5"/>, label:"Marks"      },
                { id:"highlights", icon:<Highlighter className="h-3.5 w-3.5"/>, label:"Highlights" },
              ].map(tab => (
                <button key={tab.id} onClick={() => setActiveRightTab(tab.id)}
                  className={`flex-1 flex flex-col items-center gap-0.5 py-2.5 text-xs transition-colors ${activeRightTab===tab.id ? "border-b-2 border-purple-500 text-purple-600 dark:text-purple-400":"text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"}`}>
                  {tab.icon}{tab.label}
                </button>
              ))}
            </div>

            {/* ── AI ── */}
            {activeRightTab === "ai" && (
              <div className="flex flex-col flex-1 overflow-hidden">
                <div className="chat-scroll flex-1 overflow-y-auto p-3 space-y-3" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                  {chatMessages.map((msg,i) => (
                    <div key={i} className={`flex ${msg.role==="user"?"justify-end":"justify-start"}`}>
                      <div className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${msg.role==="user"?"bg-purple-600 text-white":"bg-gray-100 dark:bg-slate-800 text-gray-800 dark:text-gray-200"}`}>
                        {msg.role === "user"
                          ? <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                          : <div dangerouslySetInnerHTML={{ __html: mdToHtml(msg.content) }} />
                        }
                        {msg.sources && (
                          <div className="mt-2 pt-2 border-t border-white/20 space-y-1">
                            {msg.sources.slice(0,2).map((s,si)=><p key={si} className="text-xs opacity-70">📖 {s.chapter}</p>)}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {aiLoading && (
                    <div className="flex justify-start">
                      <div className="bg-gray-100 dark:bg-slate-800 rounded-xl px-3 py-2 flex items-center gap-2">
                        <RotateCcw className="h-3.5 w-3.5 animate-spin text-purple-500"/>
                        <span className="text-xs text-gray-500">Thinking…</span>
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef}/>
                </div>
                <div className={`shrink-0 p-3 border-t ${t.border} space-y-2`}>
                  <div className="flex gap-1.5 flex-wrap">
                    {["Summarize this chapter","Key themes?","Who are the characters?"].map(p => (
                      <button key={p} onClick={() => setChatInput(p)}
                        className="text-xs px-2 py-1 rounded-full border border-purple-200 text-purple-600 dark:border-purple-800 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-900/20 transition-colors">
                        {p}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      placeholder="Ask about this book…" value={chatInput}
                      onChange={e => setChatInput(e.target.value)}
                      onKeyDown={e => e.key==="Enter" && !e.shiftKey && sendMessage()}
                      className="flex-1 h-8 text-sm border-purple-200 focus-visible:ring-purple-500 dark:border-purple-800"
                    />
                    <Button size="icon" onClick={sendMessage} disabled={aiLoading} className="h-8 w-8 bg-purple-600 hover:bg-purple-700">
                      <Send className="h-3.5 w-3.5"/>
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* ── Notes ── */}
            {activeRightTab === "notes" && (
              <div className="flex flex-col flex-1 overflow-hidden">
                <div className={`shrink-0 p-3 border-b ${t.border} flex items-center justify-between`}>
                  <span className="text-xs text-gray-500">{notes.length} notes</span>
                  {notes.length>0 && <Button variant="ghost" size="sm" onClick={downloadNotes} className="h-6 text-xs gap-1"><Download className="h-3 w-3"/>Export</Button>}
                </div>
                <div className="flex-1 overflow-y-auto p-3">
                  {notes.length === 0
                    ? <p className="text-xs text-gray-400 text-center mt-8">Select text → "Note" to annotate</p>
                    : <div className="space-y-3">
                        {notes.map((n,i) => (
                          <div key={n.id} className={`p-3 rounded-lg border ${t.border} ${t.surface}`}>
                            <p className="text-xs text-purple-500 mb-1">{n.chapterTitle}</p>
                            <blockquote className="text-xs italic border-l-2 border-purple-300 pl-2 mb-2 text-gray-600 dark:text-gray-400">
                              "{n.text.slice(0,100)}{n.text.length>100?"…":""}"
                            </blockquote>
                            <textarea value={n.note} rows={2} placeholder="Add your note…"
                              onChange={e => setNotes(p => p.map((x,xi) => xi===i ? {...x,note:e.target.value}:x))}
                              className={`w-full text-xs p-1.5 rounded border ${t.border} resize-none bg-transparent outline-none focus:border-purple-400`}/>
                            <div className="flex justify-between mt-1">
                              <button onClick={() => goToChapter(n.chapter)} className="text-xs text-purple-500 hover:underline">Jump to chapter</button>
                              <button onClick={() => setNotes(p => p.filter(x => x.id!==n.id))} className="text-xs text-red-400 hover:text-red-600">Delete</button>
                            </div>
                          </div>
                        ))}
                      </div>
                  }
                </div>
              </div>
            )}

            {/* ── Bookmarks ── */}
            {activeRightTab === "bookmarks" && (
              <div className="flex flex-col flex-1 overflow-hidden">
                <div className={`shrink-0 p-3 border-b ${t.border}`}>
                  <span className="text-xs text-gray-500">{bookmarks.length} bookmarks</span>
                </div>
                <div className="flex-1 overflow-y-auto p-3">
                  {bookmarks.length === 0
                    ? <p className="text-xs text-gray-400 text-center mt-8">Click the bookmark icon to save position</p>
                    : <div className="space-y-2">
                        {bookmarks.map(bm => (
                          <div key={bm.id} onClick={() => goToChapter(bm.chapter)}
                            className={`p-3 rounded-lg border ${t.border} hover:border-purple-300 dark:hover:border-purple-700 cursor-pointer transition-colors group`}>
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <BookMarked className="h-3.5 w-3.5 text-amber-500"/>
                                <span className="text-sm">{bm.chapterTitle}</span>
                              </div>
                              <button onClick={e=>{e.stopPropagation();setBookmarks(p=>p.filter(b=>b.id!==bm.id))}}
                                className="opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-600">
                                <X className="h-3.5 w-3.5"/>
                              </button>
                            </div>
                            <p className="text-xs text-gray-400 mt-1">{new Date(bm.timestamp).toLocaleDateString()}</p>
                          </div>
                        ))}
                      </div>
                  }
                </div>
              </div>
            )}

            {/* ── Highlights ── */}
            {activeRightTab === "highlights" && (
              <div className="flex flex-col flex-1 overflow-hidden">
                <div className={`shrink-0 p-3 border-b ${t.border}`}>
                  <span className="text-xs text-gray-500">{highlights.length} highlights</span>
                </div>
                <div className="flex-1 overflow-y-auto p-3">
                  {highlights.length === 0
                    ? <p className="text-xs text-gray-400 text-center mt-8">Select text and pick a highlight colour</p>
                    : <div className="space-y-2">
                        {highlights.map(h => {
                          const cls = {
                            yellow:"bg-yellow-50 border-yellow-200 dark:bg-yellow-900/20 dark:border-yellow-800",
                            green:"bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800",
                            blue:"bg-blue-50 border-blue-200 dark:bg-blue-900/20 dark:border-blue-800",
                            pink:"bg-pink-50 border-pink-200 dark:bg-pink-900/20 dark:border-pink-800",
                          }[h.color] || "bg-yellow-50 border-yellow-200";
                          return (
                            <div key={h.id} className={`p-3 rounded-lg border ${cls} group`}>
                              <p className="text-xs text-gray-600 dark:text-gray-400 mb-1">{chapters[h.chapter]?.title || `Chapter ${h.chapter+1}`}</p>
                              <p className="text-sm leading-relaxed">"{h.text.slice(0,150)}{h.text.length>150?"…":""}"</p>
                              <div className="flex justify-between items-center mt-2">
                                <button onClick={() => goToChapter(h.chapter)} className="text-xs text-purple-500 hover:underline">Go to chapter</button>
                                <button onClick={() => setHighlights(p=>p.filter(x=>x.id!==h.id))}
                                  className="text-xs text-red-400 hover:text-red-600 opacity-0 group-hover:opacity-100">Remove</button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                  }
                </div>
              </div>
            )}

          </aside>
        )}
      </div>

      {/* ── Selection Popup ── FIX 1 & 3: stable position, instant tab switch */}
      {popupOpen && selection && (
        <div
          ref={popupRef}
          className="fixed z-[200]"
          style={{
            left: Math.min(Math.max(selection.x, 130), window.innerWidth - 130),
            top:  Math.max(selection.y - 58, 70),
            transform: "translateX(-50%)",
          }}
        >
          <div className="flex items-center gap-1 bg-gray-900 rounded-xl shadow-2xl p-1.5 border border-gray-700">
            <Button size="sm" className="h-7 text-xs bg-purple-600 hover:bg-purple-700 gap-1 rounded-lg" onClick={explainSelection}>
              <Sparkles className="h-3 w-3"/> Ask AI
            </Button>
            <Button size="sm" variant="ghost" className="h-7 text-xs text-white hover:bg-gray-700 gap-1 rounded-lg" onClick={addNote}>
              <StickyNote className="h-3 w-3"/> Note
            </Button>
            <div className="flex gap-1 px-1 border-l border-gray-700">
              {HIGHLIGHT_COLORS.map(c => (
                <button key={c.name} onClick={() => addHighlight(c.name)} title={`${c.name} highlight`}
                  className={`w-5 h-5 rounded-full ${c.bg} hover:scale-110 transition-transform border border-gray-600`}/>
              ))}
            </div>
            <button onClick={dismissPopup} className="text-gray-400 hover:text-white p-0.5 ml-0.5">
              <X className="h-3.5 w-3.5"/>
            </button>
          </div>
          <div className="flex justify-center">
            <div className="w-2.5 h-2.5 bg-gray-900 border-r border-b border-gray-700 rotate-45 -mt-[1px]"/>
          </div>
        </div>
      )}
    </div>
  );
}