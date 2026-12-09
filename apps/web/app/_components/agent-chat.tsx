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
import { type Messages, type StarterTaskCopy, useI18n } from "@/lib/i18n";
import { AVAILABLE_MODELS, DEFAULT_MODEL_ID, resolveModelOption } from "@/lib/models";
import { AgentMessage } from "./agent-message";
import { EveMark } from "./brand-marks";

function StarterIcon({ kind }: { readonly kind: StarterTaskCopy["icon"] }) {
  const cls = "size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground";
  switch (kind) {
    case "code":
      return <Code2Icon className={cls} strokeWidth={1.75} />;
    case "globe":
      return <GlobeIcon className={cls} strokeWidth={1.75} />;
    case "draw":
      return <PencilIcon className={cls} strokeWidth={1.75} />;
    case "gimp":
      return <WandSparklesIcon className={cls} strokeWidth={1.75} />;
    case "office":
      return <FileSpreadsheetIcon className={cls} strokeWidth={1.75} />;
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
  const { m } = useI18n();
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
        : m.chat.modelUnavailable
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

  const wasBusyRef = useRef(false);
  useEffect(() => {
    const prevBusy = wasBusyRef.current;
    wasBusyRef.current = isBusy;
    if (prevBusy && !isBusy && desktopReady && now.kind !== "waiting-on-interaction") {
      void fetch("/api/desktop/release", { method: "POST" }).catch(() => undefined);
    }
  }, [desktopReady, isBusy, now.kind]);

  const requestCancellation = () => {
    setCancellationError(undefined);
    void agent.cancel().catch((error: unknown) => {
      setCancellationError(toErrorMessage(error, m.chat.unableToCancel));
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
        setCancellationError(m.chat.couldNotLaunchDesktop);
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
      aria-label={m.chat.sectionAria}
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
                        cause instanceof Error ? cause.message : m.chat.unableToSubmitAnswer,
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
                      <TraceTitle>{m.chat.launchingDesktop}</TraceTitle>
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
        <div className="flex min-h-0 flex-1 flex-col justify-center overflow-y-auto px-4 py-8">
          <div className="mx-auto -mt-4 flex w-full max-w-[348px] flex-col gap-5">
            <div className="flex flex-col gap-2 px-0.5">
              <EveMark className="h-[14px] self-start text-foreground/90" />
              <p className="text-[0.78125rem] leading-[1.5] text-muted-foreground">
                {m.chat.emptySubtitle}
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              {m.chat.starters.map((task) => (
                <button
                  className="group flex min-h-10 items-center justify-between gap-2.5 rounded-xl border border-border/80 bg-card/75 px-3 py-2 text-left transition-all hover:border-foreground/15 hover:bg-card hover:shadow-2xs disabled:pointer-events-none disabled:opacity-45"
                  disabled={composerDisabled || desktopBooting}
                  key={task.id}
                  onClick={() => void sendTextToAgent(task.prompt)}
                  type="button"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted/75 transition-colors group-hover:bg-accent">
                      <StarterIcon kind={task.icon} />
                    </span>
                    <span className="truncate font-medium text-[0.8125rem] leading-[1.4] text-foreground/90 group-hover:text-foreground">
                      {task.label}
                    </span>
                  </span>
                  <ArrowUpRightIcon
                    className="size-3.5 shrink-0 text-muted-foreground/35 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground/70"
                    strokeWidth={1.75}
                  />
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
            placeholder={m.chat.askPlaceholder}
          />
          <div className="flex items-center justify-between gap-2 px-2 pt-0.5 pb-2">
            <Select disabled={composerDisabled} onValueChange={handleModelChange} value={selectedModel.id}>
              <SelectTrigger
                aria-label={m.chat.modelAria}
                className="h-7! gap-1 rounded-lg border-0 bg-transparent px-2 font-medium text-[0.75rem] text-muted-foreground shadow-none hover:bg-accent/70 hover:text-foreground focus-visible:ring-1 dark:bg-transparent dark:hover:bg-accent/70 [&_svg]:size-3! [&_svg]:opacity-55"
                size="sm"
              >
                <span className="truncate">{selectedModel.label}</span>
              </SelectTrigger>
              <SelectContent
                align="start"
                className="w-56 rounded-xl border-border bg-popover/95 p-1 shadow-lg backdrop-blur-md"
                position="popper"
                side="top"
                sideOffset={8}
              >
                {AVAILABLE_MODELS.map((option) => (
                  <SelectItem
                    className="rounded-lg py-1.5 pr-8 pl-2.5 text-[0.75rem] [&>span:last-child]:w-full [&>span:last-child]:justify-between"
                    key={option.id}
                    value={option.id}
                  >
                    <span className="font-medium text-foreground">{option.label}</span>
                    <span className="text-[0.6875rem] text-muted-foreground">{option.provider}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <ComposerAction
              canCancel={turnOpen}
              hasInputText={hasInputText}
              isResuming={composerDisabled}
              onCancel={requestCancellation}
              stopAria={m.chat.stopAria}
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
  stopAria,
}: {
  readonly hasInputText: boolean;
  readonly canCancel: boolean;
  readonly isResuming: boolean;
  readonly onCancel: () => void;
  readonly stopAria: string;
}) {
  const attachments = usePromptInputAttachments();
  const canSubmit = hasInputText || attachments.files.length > 0;

  if (!canCancel || canSubmit) {
    return (
      <PromptInputSubmit
        className={canSubmit ? undefined : "opacity-35 hover:opacity-55"}
        disabled={isResuming}
      />
    );
  }

  return (
    <PromptInputButton
      aria-label={stopAria}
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
  const { m } = useI18n();
  return (
    <Message aria-live="polite" from="assistant">
      <MessageContent>
        <Trace>
          <TraceLine status="running">
            <TraceIcon>
              <BrainIcon />
            </TraceIcon>
            <TraceTitle>{activityLabel(activity, m)}</TraceTitle>
          </TraceLine>
        </Trace>
      </MessageContent>
    </Message>
  );
}

function activityLabel(activity: Activity, m: Messages): string {
  switch (activity.kind) {
    case "calling":
      return activity.names.join(", ");
    case "waiting-on-tasks":
      return m.chat.waitingOn(activity.tasks.map((task) => task.name).join(", "));
    case "compacting":
      return m.chat.compacting;
    default:
      return m.chat.thinking;
  }
}

function toErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}
