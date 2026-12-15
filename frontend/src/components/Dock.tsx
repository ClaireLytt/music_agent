import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  ChatTurn, Lyrics, Song, askLine, useActions, useAnnotateStatus,
  useFavorites, useIntro, useLineChat, useNotes, useSongs, useWordbook,
} from "../api";
import { usePlayer } from "../store";
import { SaveLabel, useSavePhase } from "./save";
import Scrollable from "./Scrollable";

function Chip({
  children, primary, onClick, disabled, title, type = "button",
}: {
  children: React.ReactNode;
  primary?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  title?: string;
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-[23px] font-medium transition-colors ${
        primary
          ? "bg-accent font-semibold text-[#0e1016] hover:brightness-110"
          : "border border-[#33333c] text-ink2 hover:border-accent hover:text-accent"
      } disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-[#33333c] disabled:hover:text-ink2`}
    >
      {children}
    </button>
  );
}

/* 解读坞卡片图标（方案 B · 双色 duotone）：手绘 viewBox 16 线性 SVG，
   accent 描边 + accent-soft 底块；非图标库，原创于本产品。 */
const DUO_FILL = "rgba(124,158,255,.16)";
function DuoSvg({ children }: { children: React.ReactNode }) {
  return (
    <svg width="20" height="20" viewBox="0 0 16 16" fill="none"
         stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"
         strokeLinejoin="round"
         className="mr-1.5 inline -translate-y-[2px] text-accent">
      {children}
    </svg>
  );
}
const IconAnn = () => (
  <DuoSvg>
    <path fill={DUO_FILL} stroke="none"
          d="M3 13l.8-2.8 7.4-7.4a1.3 1.3 0 0 1 1.9 0l.1.1a1.3 1.3 0 0 1 0 1.9L5.8 12.2 3 13z" />
    <path d="M3 13l.8-2.8 7.4-7.4a1.3 1.3 0 0 1 1.9 0l.1.1a1.3 1.3 0 0 1 0 1.9L5.8 12.2 3 13z" />
  </DuoSvg>
);
const IconChat = () => (
  <DuoSvg>
    <path fill={DUO_FILL} stroke="none"
          d="M13.5 8a5.5 5.5 0 0 1-8 4.9L2.5 13.5l.7-2.9A5.5 5.5 0 1 1 13.5 8z" />
    <path d="M13.5 8a5.5 5.5 0 0 1-8 4.9L2.5 13.5l.7-2.9A5.5 5.5 0 1 1 13.5 8z" />
    <path d="M5.5 7h5M5.5 9.3h3" />
  </DuoSvg>
);
const IconIntro = () => (
  <DuoSvg>
    <path fill={DUO_FILL} stroke="none"
          d="M8 3.6C6.9 2.7 5.2 2.3 2.8 2.5v10c2.4-.2 4.1.2 5.2 1.1V3.6z" />
    <path d="M8 3.6C6.9 2.7 5.2 2.3 2.8 2.5v10c2.4-.2 4.1.2 5.2 1.1 1.1-.9 2.8-1.3 5.2-1.1v-10C10.8 2.3 9.1 2.7 8 3.6z" />
    <path d="M8 3.6v10" />
  </DuoSvg>
);
const IconNotes = () => (
  <DuoSvg>
    <path fill={DUO_FILL} stroke="none"
          d="M12.5 9.5v-6a1 1 0 0 0-1-1h-7a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h4z" />
    <path d="M12.5 9.5v-6a1 1 0 0 0-1-1h-7a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h4zM12.5 9.5L8.5 13.5V9.5h4z" />
  </DuoSvg>
);
const IconFav = () => (
  <DuoSvg>
    <path fill={DUO_FILL} stroke="none"
          d="M8 2.3l1.7 3.4 3.8.6-2.7 2.7.6 3.8L8 11l-3.4 1.8.6-3.8-2.7-2.7 3.8-.6L8 2.3z" />
    <path d="M8 2.3l1.7 3.4 3.8.6-2.7 2.7.6 3.8L8 11l-3.4 1.8.6-3.8-2.7-2.7 3.8-.6L8 2.3z" />
  </DuoSvg>
);
const IconWords = () => (
  <DuoSvg>
    <rect fill={DUO_FILL} stroke="none" x="2.5" y="4" width="8.5" height="9.5" rx="1" />
    <rect x="2.5" y="4" width="8.5" height="9.5" rx="1" />
    <path d="M5 2.5h7.5a1 1 0 0 1 1 1V12" />
    <path d="M5 8l1.6-3 1.6 3M5.6 7h2" />
  </DuoSvg>
);
const IconTools = () => (
  <DuoSvg>
    <circle fill={DUO_FILL} stroke="none" cx="10.5" cy="5" r="1.6" />
    <circle fill={DUO_FILL} stroke="none" cx="5.5" cy="11" r="1.6" />
    <path d="M2.5 5h7M12.5 5h1M2.5 11h2M7.5 11h6" />
    <circle cx="10.5" cy="5" r="1.6" />
    <circle cx="5.5" cy="11" r="1.6" />
  </DuoSvg>
);

function Fold({
  k, id, open, children, action,
}: {
  k: React.ReactNode; id?: string; open?: boolean;
  children: React.ReactNode;
  /** 标题行右侧的动作（如「去练习」）：不能直接塞进 k，否则会跟文字挤成一行 */
  action?: React.ReactNode;
}) {
  const sum = "cursor-pointer select-none list-none p-4 text-[23px] font-semibold text-ink2 transition-colors hover:text-ink";
  return (
    <details id={id} open={open}
             className="group rounded-card border border-edge bg-panel">
      {/* 有 action 时 summary 改成 flex-wrap：窄坞里标题与按钮可换行不重叠 */}
      <summary className={action ? `${sum} flex flex-wrap items-center gap-x-2` : sum}>
        <span className="mr-1 inline-block transition-transform group-open:rotate-90">
          ▸
        </span>
        {k}
        {action && <span className="ml-auto">{action}</span>}
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  );
}

function fmt(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const inputCls =
  "min-w-0 flex-1 rounded-full border border-edge2 bg-panel2 px-3.5 py-[9px] text-[23px] text-ink placeholder:text-ink3 focus:border-accent focus:outline-none";

function AskAiCard({
  songId, line, lineText,
}: { songId: string | null; line: number | null; lineText: string }) {
  const saved = useLineChat(songId, line);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  // 切句/切歌时载入该句已保存的问答
  useEffect(() => {
    setTurns(saved.data?.history ?? []);
    setErr("");
  }, [songId, line, saved.data]);

  const send = () => {
    const text = q.trim();
    if (!text || busy || !songId || line === null || line < 0) return;
    setBusy(true);
    setErr("");
    setTurns((t) => [...t, { speaker: "user", text }]);
    setQ("");
    askLine(songId, line, text, turns)
      .then((r) => {
        // 失败路径的回答以 ⚠️ 开头且不入历史——作为错误显示而非静默丢弃
        if (r.answer.startsWith("⚠️")) setErr(r.answer.replace(/^⚠️\s*/, ""));
        setTurns(r.history);
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "提问失败"))
      .finally(() => setBusy(false));
  };

  const picked = line !== null && line >= 0;
  return (
    <Fold open
          k={<><IconChat />AI 助手{picked ? ` · 第 ${(line ?? 0) + 1} 句` : ""}</>}>
      {picked ? (
        <p className="mb-2 truncate text-center text-[23px] italic text-ink3"
           title={lineText}>
          「{lineText}」
        </p>
      ) : (
        <p className="mb-2 text-center text-[23px] text-ink3">
          点一句歌词，针对这句提问
        </p>
      )}
      {turns.length > 0 && (
        <Scrollable className="mb-2.5" contentClassName="flex max-h-72 flex-col gap-2">
          {turns.map((t, i) => (
            <div
              key={i}
              className={`max-w-[85%] whitespace-pre-line rounded-lg px-3 py-2 text-[23px] leading-relaxed ${
                t.speaker === "user"
                  ? "self-end bg-accent-soft text-ink"
                  : "self-start bg-panel2 text-ink2"
              }`}
            >
              {t.text}
            </div>
          ))}
          {busy && (
            <div className="self-start rounded-lg bg-panel2 px-3 py-2 text-[23px] text-ink3">
              思考中…
            </div>
          )}
        </Scrollable>
      )}
      {err && (
        <p className="mb-2 text-center text-[23px] text-ink3">
          提问失败：{err}
        </p>
      )}
      <div className="flex gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="针对这句歌词提问 ..."
          disabled={!picked || busy}
          className={inputCls}
        />
        <Chip primary onClick={send} disabled={!picked || busy || !q.trim()}>
          提问
        </Chip>
      </div>
    </Fold>
  );
}

export default function Dock({
  lyrics,
  song,
}: {
  lyrics: Lyrics | undefined;
  song: Song | undefined;
}) {
  const { pickedLine, timeMs, requestSeek, setSong, pickLine, setDrillReturn } =
    usePlayer();
  const navigate = useNavigate();
  const { data: allSongs = [] } = useSongs("");
  const jumpToWordLine = (title?: string, lineIndex?: number) => {
    if (!title || lineIndex === undefined || lineIndex < 0) return;
    const hit = allSongs.find((sg) => sg.title === title);
    if (!hit) return;
    if (hit.id !== song?.id) setSong(hit.id);
    pickLine(lineIndex);
  };
  // 批注/AI 助手只跟手动点选的句子，不随播放自动切换（2026-10-30 用户定）
  const line = pickedLine ?? -1;
  const ann = lyrics?.annotations[String(line)];
  const songId = song?.id ?? null;
  // 单句批注后台任务：只在「选了句且还没批注」时跟踪；
  // 任务转 done 后刷新歌词数据让新批注落地显示
  const annStatus = useAnnotateStatus(
    songId, line >= 0 && !ann ? line : null);
  const queryClient = useQueryClient();
  useEffect(() => {
    if (annStatus.data?.status === "done" && !ann) {
      void queryClient.invalidateQueries({ queryKey: ["lyrics", songId] });
    }
  }, [annStatus.data?.status, ann, songId, queryClient]);

  useEffect(() => {
    const open = () => {
      const d = document.getElementById("song-tools") as
        HTMLDetailsElement | null;
      if (!d) return;
      d.open = true;
      d.scrollIntoView({ behavior: "smooth", block: "center" });
    };
    window.addEventListener("ll-open-song-tools", open);
    return () => window.removeEventListener("ll-open-song-tools", open);
  }, []);
  const songTitle = song?.title ?? "";
  const acts = useActions(songId, songTitle);
  const intro = useIntro(songId);
  const notes = useNotes(songId);
  const wordbook = useWordbook(songTitle || null);
  const favorites = useFavorites();
  // 只显示本首歌收藏的歌词（旧数据没有 song_id，用 title 匹配兜底）
  const songFavs = (favorites.data ?? []).filter(
    (f) => (f.song_id ? f.song_id === songId : f.title === songTitle));
  const [noteText, setNoteText] = useState("");
  // 单词本里哪一条展开了 ✨AI 解释（同一时间只展开一条，长文不会铺满整个坞）
  const [aiOpen, setAiOpen] = useState<string>("");
  const [offset, setOffset] = useState<string>("");
  // 切歌/打开时带出已保存的校准值，避免每次都要重填
  useEffect(() => {
    setOffset(song ? String(song.audio_offset_ms ?? 0) : "");
  }, [songId, song?.audio_offset_ms]);
  const [toast, setToast] = useState("");
  // 偏移保存反馈（方案 C：字段确认）——反馈就在按钮/输入框上，
  // 不再依赖面板顶部那条看不见的 toast
  const { phase: offsetPhase, wrap: wrapOffsetSave } = useSavePhase();
  const saveOffsetNow = () =>
    wrapOffsetSave(() =>
      acts.saveOffset(parseInt(offset || "0", 10) || 0),
    ).catch((e) =>
      setToast(e instanceof Error ? e.message : "保存失败"));
  const fileRef = useRef<HTMLInputElement>(null);
  const lrcRef = useRef<HTMLInputElement>(null);

  const run = (p: Promise<unknown>, ok: string) =>
    p.then(() => setToast(ok)).catch((e) =>
      setToast(e instanceof Error ? e.message : "操作失败"),
    );

  const words = (wordbook.data ?? []).filter((e) => !e.word?.includes(" "));
  const phrases = (wordbook.data ?? []).filter((e) => e.word?.includes(" "));

  return (
    <Scrollable
      ariaLabel="解读面板"
      className="h-full min-h-0 border-l border-line bg-bg2"
      contentClassName="flex flex-col gap-3.5 px-[18px] py-5"
    >
      <h2 className="flex items-center text-[23px] font-semibold tracking-[0.1em] text-ink3">
        本句解读
        {toast && (
          <span className="ml-auto font-normal normal-case tracking-normal text-ink3">
            {toast}
          </span>
        )}
      </h2>

      <Fold open
            k={<><IconAnn />AI 批注{ann ? ` · 第 ${line + 1} 句` : ""}</>}>
        {ann ? (
          <div className="mx-auto text-center text-[23px] leading-[1.8] text-ink2">
            <p>{ann.summary}</p>
            {ann.metaphor_analysis && (
              <p className="mt-1 text-ink">{ann.metaphor_analysis}</p>
            )}
            {ann.wordplay && <p className="mt-1">{ann.wordplay}</p>}
            {ann.emotional_tone && (
              <p className="mt-1.5 text-[23px] text-ink3">
                情绪基调 · {ann.emotional_tone}
              </p>
            )}
          </div>
        ) : line !== null && line >= 0 ? (
          // 选中了句子但还没有批注：单句生成（后台任务 + 轮询）
          annStatus.data?.status === "running" ? (
            <p className="mx-auto text-center text-[23px] text-ink3">
              AI 正在批注这一句…（可随意切换，回来还在）
            </p>
          ) : (
            <>
              {annStatus.data?.status === "error" && (
                <p className="mb-2 text-center text-[23px] text-ink3">
                  生成失败：{annStatus.data.msg}
                </p>
              )}
              <div className="flex justify-center">
                <Chip primary
                      onClick={() => run(acts.annotateLine(line), "批注生成中…")}>
                  为这句生成批注
                </Chip>
              </div>
            </>
          )
        ) : (
          <p className="mx-auto text-center text-[23px] leading-[1.8] text-ink3">
            点一句歌词，看这句的 AI 批注
          </p>
        )}
      </Fold>

      <AskAiCard
        songId={songId}
        line={line ?? null}
        lineText={lyrics?.timed_lines?.find((l) => l.line_index === line)?.text ?? ""}
      />

      <Fold open k={<><IconIntro />歌曲导读</>}>
        {intro.data?.status === "done" ? (
          <p className="mx-auto whitespace-pre-line text-center text-[23px] leading-[1.8] text-ink2">
            {intro.data.text}
          </p>
        ) : intro.data?.status === "running" ? (
          <p className="text-center text-[23px] text-ink3">
            AI 正在通读整首歌词，生成导读…（可随意切歌，回来还在）
          </p>
        ) : (
          <>
            {intro.data?.status === "error" && (
              <p className="mb-2 text-center text-[23px] text-ink3">
                生成失败：{intro.data.text}
              </p>
            )}
            <div className="flex justify-center">
              <Chip primary onClick={() => run(acts.genIntro(), "导读生成中…")}>
                生成导读
              </Chip>
            </div>
          </>
        )}
      </Fold>

      <Fold k={<><IconNotes />听歌笔记（{notes.data?.length ?? 0}）</>}>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!noteText.trim()) return;
            run(acts.addNote(Math.floor(timeMs), noteText.trim()), "笔记已存");
            setNoteText("");
          }}
        >
          <input
            name="note-text"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder={`在 ${fmt(timeMs)} 记一条感想…`}
            className={inputCls}
          />
          <Chip primary type="submit">
            记下
          </Chip>
        </form>
        <ul className="mt-2.5 flex flex-col gap-1.5">
          {(notes.data ?? []).map((n) => (
            <li
              key={n.ts_ms}
              className="group flex items-start gap-2 rounded-lg bg-panel2 px-3 py-2"
            >
              <button
                className="font-semibold tabular-nums text-accent hover:underline"
                title="跳到这个位置"
                onClick={() => requestSeek(n.ts_ms)}
              >
                {fmt(n.ts_ms)}
              </button>
              <span className="min-w-0 flex-1 text-ink2">{n.text}</span>
              <button
                className="invisible text-ink3 hover:text-ink group-hover:visible"
                aria-label="删除笔记"
                onClick={() => run(acts.delNote(n.ts_ms), "已删除")}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      </Fold>

      <Fold k={<><IconFav />歌词收藏夹 {songFavs.length}</>}>
        <div className="mb-2">
          <Chip
            disabled={line < 0 || !songId}
            title={line < 0 ? "先在歌词区点选一句歌词" : undefined}
            onClick={() => {
              // 旧版口径：按 timed_lines 的 line_index 收藏，而非数组下标
              const tl = lyrics?.timed_lines[line];
              if (tl) run(acts.addFav(tl.line_index), "已收藏这句歌词");
            }}
          >
            ⭐ 收藏当前选中的歌词
          </Chip>
        </div>
        {songFavs.length ? (
          <ul className="flex flex-col gap-1.5">
            {songFavs.map((f) => (
              <li
                key={f.id}
                className="group flex items-start gap-2 rounded-lg bg-panel2 px-3 py-2"
              >
                <button
                  className="min-w-0 flex-1 text-left transition-colors hover:text-accent"
                  title="跳到这首歌的这句"
                  onClick={() => {
                    if (f.song_id && f.song_id !== songId) setSong(f.song_id);
                    pickLine(f.line_index);
                  }}
                >
                  <span className="text-[23px] font-medium text-ink2">{f.line}</span>
                  <span className="mt-0.5 block text-[20.7px] text-ink3">
                    {f.title}{f.artist ? ` · ${f.artist}` : ""}
                  </span>
                </button>
                <button
                  className="invisible text-ink3 hover:text-ink group-hover:visible"
                  aria-label="删除收藏"
                  onClick={() => run(acts.delFav(f.id), "已删除收藏")}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[23px] text-ink3">这首歌还没有收藏的歌词。</p>
        )}
      </Fold>

      <Fold
        k={<><IconWords /><span>单词本 {words.length} · 词组本 {phrases.length}</span></>}
        action={
          <button
            type="button"
            disabled={!song}
            title={
              song
                ? `去词汇练习，只练《${song.title}》这首歌收进来的生词`
                : "先选一首歌"
            }
            // 按钮在 <summary> 里：不拦住的话点它会顺带把折叠面板开/关
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!song) return;
              const url = `/words?song=${encodeURIComponent(song.title)}`;
              // 记下来，回到歌词页时给出「回到打字练习」的入口
              setDrillReturn(url);
              navigate(url);
            }}
            className="whitespace-nowrap rounded-full bg-accent px-3.5 py-1 text-[18.8px] font-semibold text-[#0e1016] transition-colors hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            去练习
          </button>
        }
      >
        {[
          ["单词", words] as const,
          ["词组", phrases] as const,
        ].map(([label, list]) =>
          list.length ? (
            <div key={label} className="mb-2">
              <div className="mb-1 text-[18.9px] text-ink3">{label}</div>
              <ul className="flex flex-col gap-1.5">
                {list.map((e) => (
                  <li
                    key={e.word}
                    className="group rounded-lg bg-panel2 px-3 py-2 text-[23px]"
                  >
                    <div className="flex items-center gap-2">
                      <b className="text-ink">{e.word}</b>
                      {e.phonetic && (
                        <span className="text-[23px] text-ink3">
                          /{e.phonetic}/
                        </span>
                      )}
                      <button
                        className="invisible ml-auto text-ink3 hover:text-ink group-hover:visible"
                        aria-label={`编辑 ${e.word} 的笔记`}
                        title="编辑笔记"
                        onClick={() => {
                          const v = window.prompt(
                            `「${e.word}」的笔记：`, e.note ?? "");
                          if (v !== null)
                            run(acts.setWordNote(e.word, v), "笔记已保存");
                        }}
                      >
                        📝
                      </button>
                      <button
                        className="invisible text-ink3 hover:text-ink group-hover:visible"
                        aria-label={`移除 ${e.word}`}
                        onClick={() => run(acts.removeWord(e.word), "已移除")}
                      >
                        ✕
                      </button>
                    </div>
                    {e.translation && (
                      <p className="mt-0.5 whitespace-pre-line text-[23px] text-ink2">
                        {e.translation.replace(/\\n/g, "\n")}
                      </p>
                    )}
                    {e.line && (
                      <button
                        data-word-line={e.word}
                        className="mt-0.5 block w-full truncate text-left text-[23px] text-ink3 transition-colors hover:text-accent"
                        onClick={() => jumpToWordLine(e.song, e.line_index)}
                      >
                        「{e.line}」
                      </button>
                    )}
                    {/* 收藏时一并存下的 ✨AI 解释：有这个内容的词才给按钮，
                        点开就地展开，不用再回歌词里双击一次 */}
                    {e.ai && (
                      <div className="mt-1.5">
                        <button
                          type="button"
                          aria-expanded={aiOpen === e.word}
                          title={
                            aiOpen === e.word
                              ? "收起这条 AI 解释"
                              : "展开收藏时存下的 AI 语境解释"
                          }
                          onClick={() =>
                            setAiOpen(aiOpen === e.word ? "" : e.word)
                          }
                          className="rounded-full bg-accent px-3.5 py-1 text-[18.8px] font-semibold text-[#0e1016] transition-colors hover:brightness-110"
                        >
                          {aiOpen === e.word
                            ? "收起 AI 解释"
                            : "✨ 查看 AI 解释"}
                        </button>
                        {aiOpen === e.word && (
                          <div className="mt-1.5 whitespace-pre-line rounded-lg bg-accent-soft px-2.5 py-2 text-[23px] leading-[1.5] text-ink">
                            ✨ {e.ai}
                          </div>
                        )}
                      </div>
                    )}
                    {e.note && (
                      <p className="mt-0.5 whitespace-pre-line text-[23px] text-accent">
                        📝 {e.note}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ) : null,
        )}
        {!words.length && !phrases.length && (
          <p className="text-[23px] text-ink3">
            双击歌词里的单词 → 生词卡 → 收藏，单词会跟随这首歌
          </p>
        )}
      </Fold>

      <Fold k={<><IconTools />歌曲工具</>} id="song-tools">
        <div className="flex flex-col gap-3">
          <div>
            <div className="mb-1 text-[18.9px] text-ink3">
              歌词时间校准（毫秒，正=歌词提前）
            </div>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void saveOffsetNow();
              }}
            >
              <input
                name="offset-ms"
                autoComplete="off"
                inputMode="numeric"
                value={offset}
                onChange={(e) => setOffset(e.target.value)}
                placeholder={String(song?.audio_offset_ms ?? 0)}
                className={`min-w-0 flex-1 rounded-full border bg-panel2 px-3.5 py-[9px] text-[23px] text-ink placeholder:text-ink3 transition-[border-color,box-shadow] duration-300 focus:border-accent focus:outline-none ${
                  offsetPhase === "saved"
                    ? "border-accent shadow-[0_2px_18px_-6px_rgba(124,158,255,.5)]"
                    : "border-edge2"
                }`}
              />
              <Chip primary type="submit" disabled={offsetPhase === "saving"}>
                <SaveLabel phase={offsetPhase}>保存</SaveLabel>
              </Chip>
            </form>
          </div>
          <div>
            <input
              ref={lrcRef}
              type="file"
              accept=".lrc,.txt"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f)
                  void f.text().then((text) =>
                    run(acts.uploadLrc(text), "歌词已更新"));
                e.target.value = "";
              }}
            />
            <Chip onClick={() => lrcRef.current?.click()}>
              上传 .lrc 歌词…
            </Chip>
          </div>
          <div>
            <div className="mb-1 text-[18.9px] text-ink3">
              {song?.audio_type === "local"
                ? "本地音频优先"
                : song?.audio_type === "bilibili"
                  ? "当前播放：B 站 MV 音轨——上传后将优先播放你的文件"
                  : song?.audio_type === "preview"
                    ? "当前播放：iTunes 30 秒试听——上传后将优先播放你的文件"
                    : song?.audio_type === "url"
                      ? "当前播放：外链音频——上传后将优先播放你的文件"
                      : "当前无音频——上传后即可播放"}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".mp3,.wav,.flac,.ogg,.m4a"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) run(acts.uploadAudio(f), "音频已上传，现在可以播放了");
                e.target.value = "";
              }}
            />
            <Chip onClick={() => fileRef.current?.click()}>选择音频文件…</Chip>
          </div>
        </div>
      </Fold>
    </Scrollable>
  );
}
