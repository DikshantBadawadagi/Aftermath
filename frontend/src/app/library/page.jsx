"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import {
  Search,
  BookOpen,
  Play,
  Trash2,
  Plus,
  X,
  ChevronDown,
  Bell,
  Menu,
  RefreshCw,
  Loader2,
  Library,
  BarChart3,
  Database,
  Zap,
  Clock,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  Download,
  User,
  Tag,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { BackgroundBeams } from "@/components/ui/acaternity";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

const API = "/api";

const CACHE_TTL = 60_000;
const pageCache = {
  search: {},
  library: null,
  libraryTimestamp: 0,
  stats: null,
  statsTimestamp: 0,
};

const SUBJECTS = [
  "Fiction", "Science", "Philosophy", "History", "Mathematics",
  "Technology", "Literature", "Psychology", "Economics", "Biology",
  "Mystery", "Adventure", "Poetry", "Drama", "Politics",
];

function calcProgress(progress) {
  if (!progress) return 0;
  if (typeof progress === "number") return progress;
  const { chunks_embedded = 0, total_chunks = 0 } = progress;
  if (!total_chunks) return 0;
  return Math.min(100, Math.round((chunks_embedded / total_chunks) * 100));
}

function StatusBadge({ status }) {
  const map = {
    completed: { label: "Ready", icon: CheckCircle2, cls: "border-green-200 text-green-700 dark:border-green-800 dark:text-green-400" },
    processing: { label: "Processing", icon: Loader2, cls: "border-yellow-200 text-yellow-700 dark:border-yellow-800 dark:text-yellow-400" },
    failed: { label: "Failed", icon: AlertCircle, cls: "border-red-200 text-red-700 dark:border-red-800 dark:text-red-400" },
    pending: { label: "Pending", icon: Clock, cls: "border-blue-200 text-blue-700 dark:border-blue-800 dark:text-blue-400" },
  };
  const s = map[status] ?? map.pending;
  const Icon = s.icon;
  return (
    <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border ${s.cls}`}>
      <Icon className={`h-3 w-3 ${status === "processing" ? "animate-spin" : ""}`} />
      {s.label}
    </span>
  );
}

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white dark:bg-slate-800 rounded-xl shadow-md p-5 flex items-center gap-4"
    >
      <div className={`p-3 rounded-xl ${color}`}>
        <Icon className="h-5 w-5 text-white" />
      </div>
      <div>
        <p className="text-gray-500 dark:text-gray-400 text-sm">{label}</p>
        <p className="text-gray-900 dark:text-white text-2xl font-bold">{value ?? "—"}</p>
      </div>
    </motion.div>
  );
}

// ─── FIX 1: BookCard has NO motion/animation of its own.
// The parent grid cell controls entrance entirely so there's no conflict.
function BookCard({ book, onSelect, selected }) {
  const isProcessed = book.is_processed;
  return (
    <div
      onClick={() => onSelect(book)}
      className={`relative cursor-pointer bg-white dark:bg-slate-800 border rounded-xl overflow-hidden shadow-sm
        transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 hover:scale-[1.02] active:scale-[0.98]
        ${selected
          ? "border-purple-500 ring-1 ring-purple-500/40"
          : "border-gray-200 dark:border-slate-700 hover:border-purple-300 dark:hover:border-purple-700"
        }`}
    >
      <div className="relative aspect-[2/3] w-full bg-gradient-to-br from-purple-100 to-blue-100 dark:from-purple-900/40 dark:to-blue-900/40 overflow-hidden">
        {book.cover_url ? (
          <img src={book.cover_url} alt={book.title} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <BookOpen className="h-12 w-12 text-purple-300 dark:text-purple-700" />
          </div>
        )}
        {isProcessed && (
          <div className="absolute top-2 right-2">
            <span className="flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-purple-600 text-white">
              <CheckCircle2 className="h-2.5 w-2.5" /> In Library
            </span>
          </div>
        )}
      </div>
      <div className="p-3">
        <p className="text-gray-900 dark:text-gray-100 text-sm font-semibold line-clamp-2 leading-snug mb-1">
          {book.title}
        </p>
        {book.authors?.[0] && (
          <p className="text-gray-500 dark:text-gray-400 text-xs truncate">{book.authors[0].name}</p>
        )}
        {book.download_count != null && (
          <p className="text-gray-400 dark:text-gray-500 text-[10px] mt-1 flex items-center gap-1">
            <Download className="h-2.5 w-2.5" /> {book.download_count.toLocaleString()}
          </p>
        )}
      </div>
    </div>
  );
}

// ─── Detail Panel (unchanged) ──────────────────────────────────────────────────

function DetailPanel({ book, onClose, onProcess, onDelete, onOpenPlayer }) {
  const [jobStatus, setJobStatus] = useState(null);
  const [polling, setPolling] = useState(false);
  const [actioning, setActioning] = useState(false);
  const pollRef = useRef(null);

  const fetchStatus = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/library/status/${book.id}`);
      setJobStatus(data);
      if (data.status === "completed" || data.status === "failed") {
        clearInterval(pollRef.current);
        setPolling(false);
      }
    } catch {
      setJobStatus(null);
    }
  }, [book.id]);

  useEffect(() => {
    fetchStatus();
    return () => clearInterval(pollRef.current);
  }, [fetchStatus]);

  const startPolling = () => {
    setPolling(true);
    pollRef.current = setInterval(fetchStatus, 3000);
  };

  const handleProcess = async () => {
    setActioning(true);
    try {
      await onProcess(book.id);
      startPolling();
    } finally {
      setActioning(false);
    }
  };

  const handleDelete = async () => {
    setActioning(true);
    try {
      await onDelete(book.id);
      onClose();
    } finally {
      setActioning(false);
    }
  };

  const isProcessed = book.is_processed || jobStatus?.status === "completed";
  const isProcessing = jobStatus?.status === "processing" || jobStatus?.status === "pending";

  return (
    <motion.div
      initial={{ x: 420, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 420, opacity: 0 }}
      transition={{ type: "spring", damping: 28, stiffness: 280 }}
      className="fixed top-0 right-0 h-full w-96 bg-white dark:bg-slate-900 border-l border-gray-200 dark:border-slate-700 z-50 flex flex-col shadow-2xl"
    >
      <div className="h-14 px-4 border-b border-gray-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur flex items-center justify-between sticky top-0 z-20">
        <p className="text-sm font-semibold text-gray-700 dark:text-gray-200 truncate">Book Details</p>
        <button
          onClick={onClose}
          aria-label="Close details"
          className="inline-flex items-center justify-center h-8 w-8 rounded-md border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-gray-100 dark:hover:bg-slate-700 transition-colors"
        >
          <X className="h-4 w-4 text-gray-700 dark:text-gray-200" />
        </button>
      </div>

      <ScrollArea className="flex-1">
        <div className="relative h-56 bg-gradient-to-br from-purple-100 to-blue-100 dark:from-purple-900/60 dark:to-blue-900/60 overflow-hidden">
          {book.cover_url ? (
            <img src={book.cover_url} alt={book.title} className="w-full h-full object-cover opacity-80" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <BookOpen className="h-20 w-20 text-purple-300 dark:text-purple-700" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-white dark:from-slate-900 via-transparent to-transparent" />
        </div>

        <div className="px-5 py-4 space-y-5">
          <div>
            <h2 className="text-lg font-bold bg-clip-text text-transparent bg-gradient-to-r from-purple-600 to-blue-500 leading-tight">
              {book.title}
            </h2>
            {book.authors?.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {book.authors.map((a, i) => (
                  <span key={i} className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                    <User className="h-3 w-3" /> {a.name}
                    {a.birth_year && <span className="text-gray-400 dark:text-gray-500">({a.birth_year}–{a.death_year ?? ""})</span>}
                  </span>
                ))}
              </div>
            )}
          </div>

          {book.subjects?.length > 0 && (
            <div>
              <p className="text-gray-400 dark:text-gray-500 text-xs uppercase tracking-widest mb-2 flex items-center gap-1">
                <Tag className="h-3 w-3" /> Subjects
              </p>
              <div className="flex flex-wrap gap-1.5">
                {book.subjects.slice(0, 8).map((s, i) => (
                  <span key={i} className="text-[10px] px-2 py-0.5 rounded-full border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-400 bg-purple-50 dark:bg-purple-900/20">
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          {book.download_count != null && (
            <div className="flex items-center gap-2 text-gray-400 dark:text-gray-500 text-xs">
              <Download className="h-3.5 w-3.5" />
              {book.download_count.toLocaleString()} downloads on Internet Archive
            </div>
          )}

          <div className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-gray-700 dark:text-gray-300 text-sm font-medium">Processing Status</span>
              {jobStatus ? <StatusBadge status={jobStatus.status} /> : (
                <span className="text-gray-400 dark:text-gray-500 text-xs">Not processed</span>
              )}
            </div>
            {isProcessing && (
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400">
                  <span>{calcProgress(jobStatus?.progress)}%</span>
                  <span className="animate-pulse">{jobStatus?.progress?.stage ?? "processing"}…</span>
                </div>
                <Progress value={calcProgress(jobStatus?.progress)} className="h-1.5" />
              </div>
            )}
            {isProcessed && !isProcessing && (
              <div className="flex items-center gap-2 text-green-600 dark:text-green-400 text-xs">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Book is loaded and ready for AI chat
              </div>
            )}
          </div>

          <div className="space-y-2 pt-1">
            {isProcessed && !isProcessing && (
              <Button onClick={() => onOpenPlayer(book)} className="w-full bg-purple-600 hover:bg-purple-700 text-white rounded-xl gap-2">
                <Play className="h-4 w-4" /> Open in Player
              </Button>
            )}
            {!isProcessed && !isProcessing && (
              <Button onClick={handleProcess} disabled={actioning} className="w-full bg-purple-600 hover:bg-purple-700 text-white rounded-xl gap-2">
                {actioning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                {actioning ? "Starting…" : "Process & Add to Library"}
              </Button>
            )}
            {isProcessing && (
              <Button disabled variant="outline" className="w-full rounded-xl gap-2 cursor-not-allowed">
                <Loader2 className="h-4 w-4 animate-spin" /> Processing…
              </Button>
            )}
            {(isProcessed || isProcessing) && (
              <Button onClick={handleDelete} disabled={actioning} variant="ghost"
                className="w-full text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 border-red-200 dark:border-red-800 rounded-xl gap-2">
                <Trash2 className="h-4 w-4" />
                {actioning ? "Removing…" : "Remove from Library"}
              </Button>
            )}
          </div>
        </div>
      </ScrollArea>
    </motion.div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export default function LibraryPage() {
  const router = useRouter();
  const [darkMode, setDarkMode] = useState(false);
  const [activeTab, setActiveTab] = useState("discover");
  const [user] = useState({ name: "Guest" });

  const [query, setQuery] = useState("");
  const [activeSubject, setActiveSubject] = useState(null);
  const [searchMode, setSearchMode] = useState("classic"); // "classic" or "indian"
  // ── Initialize directly from cache on mount (no flash, no extra API call) ──
  const [searchResults, setSearchResults] = useState(() => {
    const cached = pageCache.search["classic|"];
    return (cached && Date.now() - cached.timestamp < CACHE_TTL) ? cached.results : [];
  });
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const searchDebounce = useRef(null);

  const [libraryBooks, setLibraryBooks] = useState(() => {
    return (pageCache.library && Date.now() - pageCache.libraryTimestamp < CACHE_TTL) ? pageCache.library : [];
  });
  const [libraryFilter, setLibraryFilter] = useState("all");
  const [libraryLoading, setLibraryLoading] = useState(false);

  const [stats, setStats] = useState(() => {
    return (pageCache.stats && Date.now() - pageCache.statsTimestamp < CACHE_TTL) ? pageCache.stats : null;
  });
  const [statsLoading, setStatsLoading] = useState(false);
  const statsIntervalRef = useRef(null);

  // ── Progressive reveal — initialize to full length if cache already loaded ──
  const [visibleCount, setVisibleCount] = useState(() => {
    const cached = pageCache.search["classic|"];
    return (cached && Date.now() - cached.timestamp < CACHE_TTL) ? cached.results.length : 0;
  });
  const revealTimerRef = useRef(null);

  const [selectedBook, setSelectedBook] = useState(null);

  useEffect(() => () => clearInterval(revealTimerRef.current), []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  // ─── FIX 2: reveal ONE tile every 80ms.
  // 80ms > animation duration per tile (350ms) so each tile is well into
  // its animation before the next one begins — clean cascade, no overlap chaos.
  // On new search, snap visibleCount to 0 first, then start the interval.
  const revealProgressively = useCallback((total) => {
    clearInterval(revealTimerRef.current);
    // Reset to 0 synchronously so the grid is empty before we start revealing
    setVisibleCount(0);
    if (total === 0) return;

    // Use a local counter inside the closure so we don't depend on stale state
    let count = 0;
    revealTimerRef.current = setInterval(() => {
      count += 1;
      setVisibleCount(count);
      if (count >= total) clearInterval(revealTimerRef.current);
    }, 80); // 80ms per tile — fast enough to feel live, slow enough to see each card
  }, []);

  // ── Search ──────────────────────────────────────────────────────────────────
  const doSearch = useCallback(async (q, subject) => {
    const cacheKey = `${searchMode}|${q ?? ""}|${subject ?? ""}`;
    const cached = pageCache.search[cacheKey];
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      setSearchResults(cached.results);
      setSearchError(null);
      setVisibleCount(cached.results.length);
      return;
    }

    setSearchLoading(true);
    setSearchError(null);
    try {
      let res;
      if (searchMode === "indian") {
        // Indian search mode
        res = await axios.get(`${API}/books/indian`, { params: { q: q || "india" }, timeout: 90000 });
      } else if (subject) {
        // Subject search mode
        try {
          res = await axios.get(`${API}/books/subject`, { params: { topic: subject }, timeout: 90000 });
        } catch (subjectErr) {
          res = await axios.get(`${API}/books/search`, { params: { q: subject }, timeout: 90000 });
        }
      } else if (q?.trim()) {
        // Regular search mode
        res = await axios.get(`${API}/books/search`, { params: { q }, timeout: 90000 });
      } else {
        res = await axios.get(`${API}/books/search`, { params: { q: "classic" }, timeout: 90000 });
      }
      const results = res.data.results ?? [];
      pageCache.search[cacheKey] = { results, timestamp: Date.now() };
      setSearchResults(results);
      revealProgressively(results.length);
    } catch (e) {
      const msg = e.response?.data?.error ?? `Search failed. Is the backend running?`;
      setSearchError(msg);
      setSearchResults([]);
      setVisibleCount(0);
    } finally {
      setSearchLoading(false);
    }
  }, [revealProgressively, searchMode]);

  useEffect(() => {
    if (activeSubject) return;
    clearTimeout(searchDebounce.current);
    searchDebounce.current = setTimeout(() => doSearch(query, null), 450);
    return () => clearTimeout(searchDebounce.current);
  }, [query, activeSubject, doSearch, searchMode]);

  useEffect(() => {
    if (!activeSubject) return;
    doSearch("", activeSubject);
  }, [activeSubject, doSearch]);

  // Only fetch on first-ever load; subsequent mounts get state from lazy initializer above
  useEffect(() => {
    const cached = pageCache.search["classic|"];
    if (!cached || Date.now() - cached.timestamp >= CACHE_TTL) {
      doSearch("classic", null);
    }
  }, []);

  // ── Library ─────────────────────────────────────────────────────────────────
  const fetchLibraryBooks = useCallback(async (force = false) => {
    if (!force && pageCache.library && Date.now() - pageCache.libraryTimestamp < CACHE_TTL) {
      setLibraryBooks(pageCache.library);
      return;
    }
    setLibraryLoading(true);
    try {
      const [{ data: statsData }, { data: processedData }] = await Promise.all([
        axios.get(`${API}/library/stats`),
        axios.get(`${API}/library/books`),
      ]);

      const jobs = statsData.active_jobs ?? [];
      const processedBooks = processedData.books ?? [];
      const allIds = [...new Set([
        ...processedBooks.map((b) => String(b.book_id)),
        ...jobs.map((j) => String(j.book_id)),
      ])];

      const books = await Promise.all(
        allIds.map(async (bookId) => {
          const job = jobs.find((j) => String(j.book_id) === String(bookId));
          const processed = processedBooks.find((b) => String(b.book_id) === String(bookId));
          const [bookMetaRes, libraryRes] = await Promise.allSettled([
            axios.get(`${API}/books/${bookId}`),
            axios.get(`${API}/library/${bookId}/info`),
          ]);

          const b = bookMetaRes.status === "fulfilled" ? bookMetaRes.value.data : {};
          const l = libraryRes.status === "fulfilled" ? libraryRes.value.data : {};
          const hasProcessedRecord = !!processed;
          const jobStatus = job?.status ?? (hasProcessedRecord ? "completed" : "pending");
          const titleCandidates = [b.title, job?.book_title, processed?.book_title];
          const resolvedTitle = titleCandidates.find((title) => {
            const value = String(title ?? "").trim();
            return value && value.toLowerCase() !== "unknown title";
          }) ?? `Book #${bookId}`;
          const resolvedAuthors =
            (Array.isArray(b.authors) && b.authors.length > 0)
              ? b.authors
              : (processed?.authors ?? []);

          return {
            id: bookId,
            title: resolvedTitle,
            authors: resolvedAuthors,
            cover_url: b.cover_url ?? null,
            subjects: b.subjects ?? [],
            download_count: b.downloads ?? null,
            is_processed: jobStatus === "completed",
            jobStatus,
            progress: job?.progress,
            total_chunks: l.total_chunks ?? processed?.total_chunks ?? 0,
            chapters: l.chapters ?? 0,
          };
        })
      );
      pageCache.library = books;
      pageCache.libraryTimestamp = Date.now();
      setLibraryBooks(books);
    } catch (e) {
      console.error("Library load error:", e);
    } finally {
      setLibraryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "library") {
      const cacheOk = pageCache.library && Date.now() - pageCache.libraryTimestamp < CACHE_TTL;
      if (!cacheOk) fetchLibraryBooks();
    }
  }, [activeTab, fetchLibraryBooks]);

  // ── Stats ────────────────────────────────────────────────────────────────────
  const fetchStats = useCallback(async (force = false) => {
    if (!force && pageCache.stats && Date.now() - pageCache.statsTimestamp < CACHE_TTL) {
      setStats(pageCache.stats);
      return;
    }
    setStatsLoading(true);
    try {
      const { data } = await axios.get(`${API}/library/stats`);
      pageCache.stats = data;
      pageCache.statsTimestamp = Date.now();
      setStats(data);
    } catch (e) {
      console.error(e);
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "stats") {
      const cacheOk = pageCache.stats && Date.now() - pageCache.statsTimestamp < CACHE_TTL;
      if (!cacheOk) fetchStats();
      statsIntervalRef.current = setInterval(() => fetchStats(true), 5000);
    }
    return () => clearInterval(statsIntervalRef.current);
  }, [activeTab, fetchStats]);

  // ── Actions ──────────────────────────────────────────────────────────────────
  const invalidateLibraryCache = () => {
    pageCache.library = null;
    pageCache.libraryTimestamp = 0;
    pageCache.stats = null;
    pageCache.statsTimestamp = 0;
  };

  const handleProcess = async (bookId) => {
    try {
      console.log('📤 Processing book:', { bookId, type: typeof bookId });
      const payload = { book_id: String(bookId) };
      console.log('📤 Sending payload:', JSON.stringify(payload));
      const { data } = await axios.post(`${API}/library/process`, payload);
      console.log('✅ Process response:', data);
      invalidateLibraryCache();
      setSearchResults((prev) => prev.map((b) => String(b.id) === String(bookId) ? { ...b, is_processed: false } : b));
      return data;
    } catch (err) {
      console.error('❌ Process error:', err.response?.data || err.message);
      throw err;
    }
  };

  const handleDelete = async (bookId) => {
    await axios.delete(`${API}/library/${bookId}`);
    invalidateLibraryCache();
    setSearchResults((prev) => prev.map((b) => String(b.id) === String(bookId) ? { ...b, is_processed: false } : b));
    setLibraryBooks((prev) => prev.filter((b) => String(b.id) !== String(bookId)));
  };

  const handleOpenPlayer = (book) => router.push(`/player?bookId=${book.id}`);

  const filteredLibrary = libraryBooks.filter((b) => libraryFilter === "all" ? true : b.jobStatus === libraryFilter);

  return (
    <div className={`min-h-screen ${darkMode ? "dark" : ""}`}>
      <div className="relative">
        <BackgroundBeams className="absolute top-0 left-0 h-full w-full z-0" />

        <header className="sticky top-0 z-50 border-b bg-white/80 backdrop-blur-md dark:bg-slate-900/80 dark:border-slate-700">
          <div className="container mx-auto flex h-16 items-center justify-between px-4">
            <div className="flex items-center gap-2">
              <Menu className="h-6 w-6 lg:hidden" />
              <div className="flex items-center gap-2 cursor-pointer" onClick={() => router.push("/test")}>
                <Play className="h-6 w-6 text-purple-600 dark:text-purple-400" />
                <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-purple-600 to-blue-500">Vision</h1>
              </div>
            </div>
            <div className="hidden md:flex items-center gap-6">
              <Button variant="ghost" className="text-sm" onClick={() => router.push("/test")}>Discover</Button>
              <Button variant="ghost" className="text-sm text-purple-600 dark:text-purple-400 font-semibold" onClick={() => router.push("/library")}>Library</Button>
              <Button variant="ghost" className="text-sm">My Courses</Button>
              <Button variant="ghost" className="text-sm">Community</Button>
            </div>
            <div className="flex items-center gap-4">
              <div className="relative hidden md:block">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  type="search" placeholder="Search books…" value={query}
                  onChange={(e) => { setQuery(e.target.value); setActiveSubject(null); }}
                  className="w-[200px] pl-8 rounded-full bg-background"
                />
              </div>
              <Button variant="ghost" size="icon" className="relative">
                <Bell className="h-5 w-5" />
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-medium text-white">3</span>
              </Button>
              <div className="flex items-center gap-2">
                <Switch checked={darkMode} onCheckedChange={setDarkMode} className="data-[state=checked]:bg-purple-600" />
                <Label className="text-sm">{darkMode ? "Dark" : "Light"}</Label>
              </div>
              <div className="flex items-center gap-2">
                <Avatar>
                  <AvatarImage src="/placeholder.svg?height=32&width=32" alt="User" />
                  <AvatarFallback>{user.name.slice(0, 1)}</AvatarFallback>
                </Avatar>
                <div className="hidden md:block text-sm font-medium">{user.name}</div>
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              </div>
            </div>
          </div>
        </header>

        <main className="container mx-auto px-4 py-6 relative z-10">
          <div className="mb-6">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
              <div className="flex items-center gap-3 mb-1">
                <Library className="h-7 w-7 text-purple-600 dark:text-purple-400" />
                <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-purple-600 to-blue-500">Your Library</h1>
              </div>
              <p className="text-muted-foreground text-sm">Discover, process, and chat with thousands of books from Project Gutenberg.</p>
            </motion.div>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
              <TabsList className="w-auto justify-start flex rounded-none bg-transparent border-b dark:border-gray-700">
                {[
                  { value: "discover", label: "Discover", icon: Search },
                  { value: "library", label: "My Library", icon: BookOpen },
                  { value: "stats", label: "Stats", icon: BarChart3 },
                ].map(({ value, label, icon: Icon }) => (
                  <TabsTrigger key={value} value={value}
                    className="data-[state=active]:border-b-2 px-6 flex items-center gap-1.5 data-[state=active]:border-purple-500 rounded-none data-[state=active]:shadow-none text-sm">
                    <Icon className="h-4 w-4" />{label}
                  </TabsTrigger>
                ))}
              </TabsList>
              <button onClick={() => { fetchStats(true); fetchLibraryBooks(true); }}
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </button>
            </div>

            {/* ── DISCOVER ── */}
            <TabsContent value="discover" className="mt-0">
              <div className="md:hidden mb-4 relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Search books…" value={query}
                  onChange={(e) => { setQuery(e.target.value); setActiveSubject(null); }}
                  className="pl-9" />
              </div>

              {/* Subject chips */}
              <div className="flex gap-2 overflow-x-auto pb-2 mb-5" style={{ scrollbarWidth: "none" }}>
                <button
                  onClick={() => { setSearchMode("classic"); setActiveSubject(null); setQuery(""); doSearch("classic", null); }}
                  className={`flex-shrink-0 px-3 py-1 text-xs rounded-full border transition-colors ${
                    searchMode === "classic" && !activeSubject ? "bg-purple-600 border-purple-600 text-white" : "border-gray-200 dark:border-slate-700 text-gray-600 dark:text-gray-400 hover:border-purple-300 dark:hover:border-purple-700"}`}>
                  All
                </button>
                <button
                  onClick={() => { setSearchMode("indian"); setActiveSubject(null); setQuery(""); doSearch("india", null); }}
                  className={`flex-shrink-0 px-3 py-1 text-xs rounded-full border transition-colors ${
                    searchMode === "indian" ? "bg-blue-600 border-blue-600 text-white" : "border-gray-200 dark:border-slate-700 text-gray-600 dark:text-gray-400 hover:border-blue-300 dark:hover:border-blue-700"}`}>
                  🇮🇳 Indian
                </button>
                {SUBJECTS.map((s) => (
                  <button key={s} onClick={() => { setSearchMode("classic"); setActiveSubject(s); setQuery(""); }}
                    className={`flex-shrink-0 px-3 py-1 text-xs rounded-full border transition-colors ${
                      activeSubject === s ? "bg-purple-600 border-purple-600 text-white" : "border-gray-200 dark:border-slate-700 text-gray-600 dark:text-gray-400 hover:border-purple-300 dark:hover:border-purple-700"}`}>
                    {s}
                  </button>
                ))}
              </div>

              <p className="text-muted-foreground text-sm mb-4">
                {searchLoading ? "Searching…"
                  : visibleCount < searchResults.length
                    ? <span>Showing <span className="text-purple-600 dark:text-purple-400 font-medium">{visibleCount}</span> of {searchResults.length}…</span>
                    : `${searchResults.length} book${searchResults.length !== 1 ? "s" : ""} found`}
                {searchMode === "indian" && <span className="ml-2 text-blue-600 dark:text-blue-400">from Indian collections</span>}
                {activeSubject && <span className="ml-2 text-purple-600 dark:text-purple-400">in "{activeSubject}"</span>}
              </p>

              {/* ─── THE GRID ─── */}
              {searchLoading ? (
                <div className="flex items-center justify-center py-24">
                  <Loader2 className="h-8 w-8 text-purple-600 dark:text-purple-400 animate-spin" />
                </div>
              ) : searchError ? (
                <div className="py-16 flex flex-col items-center gap-3 text-red-500 dark:text-red-400">
                  <AlertCircle className="h-10 w-10" />
                  <p className="font-medium text-center max-w-sm">{searchError}</p>
                  <Button onClick={() => doSearch(query || "classic", activeSubject)} variant="outline" size="sm"
                    className="mt-1 border-red-200 dark:border-red-800">
                    <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Retry
                  </Button>
                </div>
              ) : (
                // ─── FIX 3: plain div grid, NO motion.div layout wrapper.
                // Each tile is a motion.div with a unique key so React never
                // re-animates tiles already on screen. The index-based `delay`
                // gives a staggered waterfall without any interval fighting the animation.
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                  {searchResults.slice(0, visibleCount).map((book, i) => (
                    <motion.div
                      key={book.id}
                      initial={{ opacity: 0, y: 24, scale: 0.92 }}
                      animate={{ opacity: 1, y: 0,  scale: 1    }}
                      transition={{
                        duration: 0.35,
                        ease: [0.22, 1, 0.36, 1],
                        // Each tile animates after the previous one has had 60ms head-start.
                        // Because the interval adds 1 tile per 80ms, delay here is 0 —
                        // the timing gap between tiles IS the interval cadence.
                        // But we add a tiny offset so tiles that render in the same
                        // React flush still visually cascade:
                        delay: 0,
                      }}
                    >
                      <BookCard
                        book={book}
                        onSelect={setSelectedBook}
                        selected={selectedBook?.id === book.id}
                      />
                    </motion.div>
                  ))}
                  {searchResults.length === 0 && (
                    <div className="col-span-full py-24 flex flex-col items-center gap-3 text-gray-300 dark:text-gray-600">
                      <BookOpen className="h-12 w-12" />
                      <p>No books found. Try a different search.</p>
                    </div>
                  )}
                </div>
              )}
            </TabsContent>

            {/* ── MY LIBRARY ── */}
            <TabsContent value="library" className="mt-0">
              <div className="flex gap-2 mb-5 flex-wrap">
                {["all", "completed", "processing", "failed"].map((f) => (
                  <button key={f} onClick={() => setLibraryFilter(f)}
                    className={`px-3 py-1 text-xs rounded-full border capitalize transition-colors ${
                      libraryFilter === f ? "bg-purple-600 border-purple-600 text-white" : "border-gray-200 dark:border-slate-700 text-gray-600 dark:text-gray-400 hover:border-purple-300 dark:hover:border-purple-700"}`}>
                    {f}
                  </button>
                ))}
                <button onClick={() => fetchLibraryBooks(true)} className="ml-auto flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors">
                  <RefreshCw className={`h-3.5 w-3.5 ${libraryLoading ? "animate-spin" : ""}`} />
                </button>
              </div>

              {libraryLoading ? (
                <div className="flex items-center justify-center py-24">
                  <Loader2 className="h-8 w-8 text-purple-600 dark:text-purple-400 animate-spin" />
                </div>
              ) : filteredLibrary.length === 0 ? (
                <div className="py-24 flex flex-col items-center gap-4 text-gray-400 dark:text-gray-500">
                  <BookOpen className="h-14 w-14" />
                  <p className="text-lg">Your library is empty.</p>
                  <p className="text-sm">Go to Discover and process a book to add it here.</p>
                  <Button onClick={() => setActiveTab("discover")} className="mt-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl">Browse Books</Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredLibrary.map((book, i) => (
                    <motion.div key={book.id}
                      initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      onClick={() => setSelectedBook(book)}
                      className="bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl p-4 flex items-center gap-4 hover:border-purple-300 dark:hover:border-purple-700 hover:shadow-md transition-all cursor-pointer">
                      <div className="w-12 h-16 rounded-lg bg-gradient-to-br from-purple-100 to-blue-100 dark:from-purple-900/40 dark:to-blue-900/40 flex-shrink-0 overflow-hidden">
                        {book.cover_url
                          ? <img src={book.cover_url} alt={book.title} className="w-full h-full object-cover" />
                          : <div className="w-full h-full flex items-center justify-center"><BookOpen className="h-5 w-5 text-purple-400" /></div>}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-gray-900 dark:text-gray-100 font-medium truncate">{book.title}</p>
                        {book.authors?.[0] && <p className="text-gray-500 dark:text-gray-400 text-xs truncate">{book.authors[0].name}</p>}
                        {book.jobStatus === "processing" && (
                          <div className="mt-2 space-y-1">
                            <Progress value={calcProgress(book.progress)} className="h-1" />
                            <p className="text-yellow-600 dark:text-yellow-400 text-[10px]">{calcProgress(book.progress)}% · {book.progress?.stage ?? "processing"}</p>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <StatusBadge status={book.jobStatus} />
                        {book.jobStatus === "completed" && (
                          <button onClick={(e) => { e.stopPropagation(); handleOpenPlayer(book); }}
                            className="p-1.5 rounded-lg bg-purple-100 dark:bg-purple-900/30 hover:bg-purple-200 dark:hover:bg-purple-900/50 text-purple-600 dark:text-purple-400 transition-colors">
                            <Play className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button onClick={(e) => { e.stopPropagation(); handleDelete(book.id); }}
                          className="p-1.5 rounded-lg bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 text-red-500 transition-colors">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                        <ChevronRight className="h-4 w-4 text-gray-300 dark:text-gray-600" />
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* ── STATS ── */}
            <TabsContent value="stats" className="mt-0">
              {statsLoading && !stats ? (
                <div className="flex items-center justify-center py-24">
                  <Loader2 className="h-8 w-8 text-purple-600 dark:text-purple-400 animate-spin" />
                </div>
              ) : (
                <div className="space-y-8">
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    <StatCard icon={Database} label="Total Chunks" value={stats?.total_chunks ?? 0} color="bg-blue-600" />
                    <StatCard icon={Zap} label="Active Jobs" value={stats?.active_jobs?.length ?? 0} color="bg-yellow-600" />
                    <StatCard icon={BarChart3} label="Embeddings" value={stats?.total_embeddings ?? stats?.total_chunks ?? "—"} color="bg-green-600" />
                  </div>

                  <div className="bg-white dark:bg-slate-900 rounded-xl shadow-md p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-semibold flex items-center gap-2"><Zap className="h-4 w-4 text-yellow-500" /> Active Jobs</h3>
                      <span className="text-muted-foreground text-xs flex items-center gap-1">
                        <RefreshCw className={`h-3 w-3 ${statsLoading ? "animate-spin" : ""}`} /> Auto-refresh 5s
                      </span>
                    </div>
                    {(!stats?.active_jobs || stats.active_jobs.length === 0) ? (
                      <div className="py-10 text-center text-muted-foreground text-sm">No active jobs right now.</div>
                    ) : (
                      <div className="space-y-3">
                        {stats.active_jobs.map((job, i) => (
                          <motion.div key={job.job_id ?? i}
                            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.05 }}
                            className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl p-4 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium">{job.book_title ?? `Book #${job.book_id}`}</span>
                              <StatusBadge status={job.status} />
                            </div>
                            <div className="space-y-1">
                              <div className="flex justify-between text-xs text-muted-foreground">
                                <span>{calcProgress(job.progress)}%</span><span>{job.progress?.stage ?? job.status}</span>
                              </div>
                              <Progress value={calcProgress(job.progress)} className="h-1.5" />
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    )}
                  </div>

                  {stats && (
                    <details className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl overflow-hidden shadow-sm">
                      <summary className="px-4 py-3 text-muted-foreground text-xs cursor-pointer hover:text-foreground transition-colors">Raw Stats</summary>
                      <pre className="px-4 pb-4 text-[10px] text-muted-foreground overflow-x-auto">{JSON.stringify(stats, null, 2)}</pre>
                    </details>
                  )}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </main>

        <AnimatePresence>
          {selectedBook && (
            <>
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                onClick={() => setSelectedBook(null)}
                className="fixed inset-0 bg-black/40 z-40 md:hidden" />
              <DetailPanel
                book={selectedBook}
                onClose={() => setSelectedBook(null)}
                onProcess={handleProcess}
                onDelete={handleDelete}
                onOpenPlayer={handleOpenPlayer}
              />
            </>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}