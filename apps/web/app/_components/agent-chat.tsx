"use client";

import { SessionNotActiveError, type MessagePart } from "eve/client";
import {
  activeTurn,
  activity,
  failure,
  interaction,
  interactions,
  turns,
  type Activity,
} from "eve/events";
import { useEveAgent } from "eve/react";
import {
  AlertCircleIcon,
  ArrowUpRightIcon,
  BrainIcon,
  Code2Icon,
  FileSpreadsheetIcon,
  GlobeIcon,
  PencilIcon,
  SquareIcon,
  WandSparklesIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { WEB_CHAT_AGENT } from "@/app/eve-agent";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
  ConversationTopFade,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputButton,
  type PromptInputMessage,
  PromptInputSubmit,
  PromptInputTextarea,
  usePromptInputAttachments,
} from "@/components/ai-elements/prompt-input";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Trace, TraceIcon, TraceLine, TraceTitle } from "@/components/ui/trace";
import { AVAILABLE_MODELS, DEFAULT_MODEL_ID, resolveModelOption } from "@/lib/models";
import { AgentMessage } from "./agent-message";
import { EveMark } from "./brand-marks";

interface StarterTask {
  readonly id: string;
  readonly label: string;
  readonly prompt: string;
  readonly icon: "code" | "globe" | "draw" | "gimp" | "office";
}

const STARTER_TASKS: readonly StarterTask[] = [
  {
    id: "vscode-chrome",
    label: "VS Code + Chrome",
    icon: "code",
    prompt:
      "Open VS Code and Chrome as two windows, build a clean lightweight page in /workspace/input/hi0-demo-app, and preview it live in Chrome.",
  },
  {
    id: "hn-github",
    label: "HN & GitHub Trending",
    icon: "globe",
    prompt:
      "Browse Hacker News and GitHub Trending in Chrome, pick today's most interesting highlights, and turn them into a clean briefing page.",
  },
  {
    id: "co-draw",
    label: "Co-draw with eve",
    icon: "draw",
    prompt:
      "Open the drawing canvas and freely sketch half of something fun, then hand control to me so I can draw the other half and let you wrap it up.",
  },
  {
    id: "gimp-edit",
    label: "Retouch photo in GIMP",
    icon: "gimp",
    prompt:
      "Open /workspace/input/rainbow-cat.png in GIMP, enhance its colors and contrast, and export the finished image.",
  },
  {
    id: "office-report",
    label: "Calc financials → Writer report",
    icon: "office",
    prompt:
      "Create a financial summary with a chart in LibreOffice Calc, then turn it into a clean report in LibreOffice Writer.",
  },
];

function StarterIcon({ kind }: { readonly kind: StarterTask["icon"] }) {
  const cls = "size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground";
  switch (kind) {
    case "code":
      return <Code2Icon className={cls} />;
    case "globe":
      return <GlobeIcon className={cls} />;
    case "draw":
      return <PencilIcon className={cls} />;
    case "gimp":
      return <WandSparklesIcon className={cls} />;
    case "office":
      return <FileSpreadsheetIcon className={cls} />;
  }
}

export function AgentChat({
  sessionId,
  desktopReady,
  desktopBooting,
  onEnsureDesktop,
  onActiveSessionChange,
}: {
  readonly sessionId?: string;
  readonly sessionless?: boolean;
  readonly desktopReady: boolean;
  readonly desktopBooting: boolean;
  readonly onEnsureDesktop: () => Promise<boolean>;
  readonly onActiveSessionChange?: (active: boolean) => void;
}) {
  const [cancellationError, setCancellationError] = useState<string>();
  const [hasInputText, setHasInputText] = useState(false);
  const [startingDesktopForTurn, setStartingDesktopForTurn] = useState(false);
  const [modelId, setModelId] = useState<string>(DEFAULT_MODEL_ID);
  const hasSubmittedMessage = useRef(false);
  const modelSaveRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    try {
      const cached = window.localStorage.getItem("eve:hi0:model");
      if (cached) setModelId(resolveModelOption(cached).id);
    } catch {
      // Ignore storage errors.
    }
    let cancelled = false;
    void fetch("/api/model", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ok?: boolean; modelId?: string } | null) => {
        if (cancelled || !data?.ok || !data.modelId) return;
        const resolved = resolveModelOption(data.modelId).id;
        setModelId(resolved);
        try {
          window.localStorage.setItem("eve:hi0:model", resolved);
        } catch {
          // Ignore storage errors.
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const handleModelChange = (nextId: string) => {
    const resolved = resolveModelOption(nextId).id;
    setModelId(resolved);
    try {
      window.localStorage.setItem("eve:hi0:model", resolved);
    } catch {
      // Ignore storage errors.
    }
    const saveTask = fetch("/api/model", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ modelId: resolved }),
    })
      .then(() => undefined)
      .catch(() => undefined)
      .finally(() => {
        if (modelSaveRef.current === saveTask) {
          modelSaveRef.current = null;
        }
      });
    modelSaveRef.current = saveTask;
  };

  const replaceSessionRoute = (nextSessionId: string) => {
    if (sessionId !== undefined) return;
    const pathname = `/s/${encodeURIComponent(nextSessionId)}`;
    if (window.location.pathname === pathname) return;
    History.prototype.replaceState.call(window.history, window.history.state, "", pathname);
  };

  const agent = useEveAgent({
    agent: WEB_CHAT_AGENT,
    prewarm: hasInputText && desktopReady,
    initialSession:
      sessionId === undefined
        ? undefined
        : {
            sessionId,
            streamIndex: 0,
          },
    resume: sessionId !== undefined,
    onSessionChange(session) {
      if (hasSubmittedMessage.current && session !== undefined) {
        replaceSessionRoute(session.sessionId);
      }
    },
  });

  const isBusy = agent.status === "busy";
  const turnOpen = activeTurn(agent.view) !== undefined;
  const isResuming = agent.status === "resuming";
  const isEmpty = agent.messages.length === 0;
  const lastMessage = agent.messages.at(-1);
  const isPendingAssistantShell =
    lastMessage?.role === "assistant" && lastMessage.parts.length === 0;
  const now = activity(agent.view);
  const showPendingThinking =
    isBusy &&
    now.kind !== "waiting-on-interaction" &&
    (lastMessage?.role !== "assistant" || isPendingAssistantShell);
  const failed =
    isBusy || isResuming ? undefined : failure(agent.view, turns(agent.view).at(-1)?.turnId);
  const turnFailure =
    failed?.code === "MODEL_CALL_FAILED"
      ? failed.hint !== undefined
        ? `${failed.message} ${failed.hint}`
        : "The model is temporarily unavailable. Please try again."
      : failed?.message;
  const errorMessage = cancellationError ?? agent.error?.message ?? turnFailure;
  const hasConversationContent = !isEmpty || errorMessage !== undefined;
  const showConversationLayout = isResuming || hasConversationContent;
  const activeSessionId = sessionId ?? agent.session?.sessionId;
  const sessionEnded =
    SessionNotActiveError.is(agent.error) && agent.error.code === "session_not_active";
  const canRespond = (interactionId: string) =>
    !isResuming && !sessionEnded && interaction(agent.view, interactionId)?.status === "open";
  const questionsFor = (callId: string) =>
    interactions(agent.view).filter(
      (input) => input.request.kind === "question" && input.call?.callId === callId,
    );

  useEffect(() => {
    onActiveSessionChange?.(activeSessionId !== undefined || hasConversationContent);
  }, [activeSessionId, hasConversationContent, onActiveSessionChange]);

  const requestCancellation = () => {
    setCancellationError(undefined);
    void agent.cancel().catch((error: unknown) => {
      setCancellationError(toErrorMessage(error));
    });
  };

  const sendTextToAgent = async (text: string, files: PromptInputMessage["files"] = []) => {
    if ((text.length === 0 && files.length === 0) || isResuming || startingDesktopForTurn) return;

    setCancellationError(undefined);
    if (modelSaveRef.current) {
      await modelSaveRef.current;
    }
    if (!desktopReady) {
      setStartingDesktopForTurn(true);
      const ok = await onEnsureDesktop();
      setStartingDesktopForTurn(false);
      if (!ok) {
        setCancellationError("Could not launch desktop.");
        return;
      }
    }

    setHasInputText(false);
    hasSubmittedMessage.current = true;
    if (agent.session !== undefined) replaceSessionRoute(agent.session.sessionId);
    const options = turnOpen ? { turnPolicy: "steer" as const } : undefined;

    if (files.length === 0) {
      await agent.send(text, options);
      return;
    }

    const parts: MessagePart[] = [];
    if (text.length > 0) {
      parts.push({ text, type: "text" });
    }
    for (const file of files) {
      parts.push({
        data: file.url,
        filename: file.filename,
        mediaType: file.mediaType,
        type: "file",
      });
    }

    await agent.send(parts, options);
  };

  const handleSubmit = async (message: PromptInputMessage) => {
    await sendTextToAgent(message.text.trim(), message.files);
  };

  const composerDisabled = isResuming || startingDesktopForTurn;
  const selectedModel = resolveModelOption(modelId);

  return (
    <section
      aria-label="eve chat"
      className="relative flex h-full min-h-0 flex-col bg-background text-foreground"
    >
      {showConversationLayout ? (
        <Conversation
          className="min-h-0 flex-1"
          initial={sessionId === undefined ? undefined : false}
          resize={activeSessionId === undefined ? "smooth" : "instant"}
          scrollRestorationKey={
            isEmpty || activeSessionId === undefined
              ? undefined
              : `eve:hi0-web-chat-scroll:${activeSessionId}`
          }
        >
          <ConversationTopFade className="top-0" />
          <ConversationContent className="mx-auto w-full max-w-2xl gap-5 px-4 pt-5 pb-6">
            {agent.messages.map((message) =>
              showPendingThinking &&
              isPendingAssistantShell &&
              message.id === lastMessage.id ? null : (
                <AgentMessage
                  canRespond={canRespond}
                  key={message.id}
                  message={message}
                  questionsFor={questionsFor}
                  view={agent.view}
                  onAnswers={async (answers) => {
                    setCancellationError(undefined);
                    await agent.respond(answers).catch((cause: unknown) => {
                      setCancellationError(
                        cause instanceof Error ? cause.message : "Unable to submit the answer.",
                      );
                    });
                  }}
                />
              ),
            )}
            {startingDesktopForTurn ? (
              <Message aria-live="polite" from="assistant">
                <MessageContent>
                  <Trace>
                    <TraceLine status="running">
                      <TraceIcon>
                        <BrainIcon />
                      </TraceIcon>
                      <TraceTitle>Launching desktop…</TraceTitle>
                    </TraceLine>
                  </Trace>
                </MessageContent>
              </Message>
            ) : null}
            {showPendingThinking ? <PendingActivity activity={now} /> : null}
            {errorMessage ? <ErrorMessage message={errorMessage} /> : null}
          </ConversationContent>
          <ConversationScrollButton />
        </Conversation>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col justify-center overflow-y-auto px-3.5 py-8">
          <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
            <EveMark className="ml-0.5 h-[15px] self-start text-foreground/90" />

            <div className="flex flex-col gap-1.5">
              {STARTER_TASKS.map((task) => (
                <button
                  className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-card/60 px-3.5 py-2.5 text-left transition-colors hover:border-foreground/15 hover:bg-accent/60 disabled:pointer-events-none disabled:opacity-45"
                  disabled={composerDisabled || desktopBooting}
                  key={task.id}
                  onClick={() => void sendTextToAgent(task.prompt)}
                  type="button"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <StarterIcon kind={task.icon} />
                    <span className="truncate font-medium text-[13px] text-foreground/90 group-hover:text-foreground">
                      {task.label}
                    </span>
                  </span>
                  <ArrowUpRightIcon className="size-3.5 shrink-0 text-muted-foreground/40 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground/75" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="shrink-0 bg-background px-3.5 pt-1.5 pb-3.5">
        <PromptInput onSubmit={handleSubmit}>
          <PromptInputTextarea
            disabled={composerDisabled}
            onChange={(event) => setHasInputText(event.currentTarget.value.trim().length > 0)}
            placeholder="Ask eve…"
          />
          <div className="flex items-center justify-between gap-2 px-2 pt-0.5 pb-2">
            <Select disabled={composerDisabled} onValueChange={handleModelChange} value={selectedModel.id}>
              <SelectTrigger
                aria-label="Model"
                className="h-7 gap-1.5 rounded-full border-0 bg-transparent px-2.5 font-medium text-muted-foreground text-xs shadow-none hover:bg-accent/70 hover:text-foreground focus-visible:ring-1 dark:bg-transparent dark:hover:bg-accent/70 [&_svg]:size-3.5"
                size="sm"
              >
                <span className="truncate">{selectedModel.label}</span>
              </SelectTrigger>
              <SelectContent
                align="start"
                className="w-60 rounded-xl border-border bg-popover/95 p-1 shadow-lg backdrop-blur-md"
                position="popper"
                side="top"
                sideOffset={8}
              >
                {AVAILABLE_MODELS.map((option) => (
                  <SelectItem
                    className="rounded-lg py-2 pr-8 pl-2.5 text-xs [&>span:last-child]:w-full [&>span:last-child]:justify-between"
                    key={option.id}
                    value={option.id}
                  >
                    <span className="font-medium text-foreground">{option.label}</span>
                    <span className="text-[11px] text-muted-foreground">{option.provider}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <ComposerAction
              canCancel={turnOpen}
              hasInputText={hasInputText}
              isResuming={composerDisabled}
              onCancel={requestCancellation}
            />
          </div>
        </PromptInput>
      </div>
    </section>
  );
}

function ComposerAction({
  hasInputText,
  canCancel,
  isResuming,
  onCancel,
}: {
  readonly hasInputText: boolean;
  readonly canCancel: boolean;
  readonly isResuming: boolean;
  readonly onCancel: () => void;
}) {
  const attachments = usePromptInputAttachments();
  const canSubmit = hasInputText || attachments.files.length > 0;

  if (!canCancel || canSubmit) {
    return <PromptInputSubmit disabled={isResuming} />;
  }

  return (
    <PromptInputButton
      aria-label="Stop"
      className="size-7 shrink-0 rounded-full"
      onClick={onCancel}
      variant="outline"
    >
      <SquareIcon className="size-2.5 fill-current" />
    </PromptInputButton>
  );
}

function ErrorMessage({ message }: { readonly message: string }) {
  return (
    <Message className="max-w-full" from="assistant">
      <MessageContent>
        <div
          className="flex w-full items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs"
          role="alert"
        >
          <AlertCircleIcon className="mt-0.5 size-3.5 shrink-0 text-destructive" />
          <span className="text-foreground/90">{message}</span>
        </div>
      </MessageContent>
    </Message>
  );
}

function PendingActivity({ activity }: { readonly activity: Activity }) {
  return (
    <Message aria-live="polite" from="assistant">
      <MessageContent>
        <Trace>
          <TraceLine status="running">
            <TraceIcon>
              <BrainIcon />
            </TraceIcon>
            <TraceTitle>{activityLabel(activity)}</TraceTitle>
          </TraceLine>
        </Trace>
      </MessageContent>
    </Message>
  );
}

function activityLabel(activity: Activity): string {
  switch (activity.kind) {
    case "calling":
      return activity.names.join(", ");
    case "waiting-on-tasks":
      return `Waiting on ${activity.tasks.map((task) => task.name).join(", ")}`;
    case "compacting":
      return "Compacting";
    default:
      return "Thinking";
  }
}

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unable to cancel.";
}
