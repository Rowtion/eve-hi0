"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Locale = "en" | "zh";

const STORAGE_KEY = "eve:hi0:locale";
export const LOCALE_COOKIE_NAME = "eve_hi0_locale";

function writeLocaleCookie(next: Locale) {
  try {
    document.cookie = `${LOCALE_COOKIE_NAME}=${next}; path=/; max-age=31536000; samesite=lax`;
  } catch {
    // Ignore restricted cookie environments.
  }
}

export interface StarterTaskCopy {
  readonly id: string;
  readonly label: string;
  readonly prompt: string;
  readonly icon: "code" | "globe" | "draw" | "diagram" | "office";
}

export interface Messages {
  readonly common: {
    readonly languageToggleLabel: string;
    readonly languageToggleTooltip: string;
    readonly networkError: string;
    readonly close: string;
    readonly done: string;
  };
  readonly gate: {
    readonly passwordPlaceholder: string;
    readonly continueLabel: string;
    readonly incorrectPassword: string;
    readonly envPrefix: string;
    readonly envSuffix: string;
  };
  readonly workspace: {
    readonly homeAria: string;
    readonly githubTitle: string;
    readonly githubAria: string;
    readonly howItWorks: string;
    readonly newChat: string;
    readonly newChatAria: string;
    readonly tabChat: string;
    readonly tabDesktop: string;
    readonly liveStatus: string;
    readonly extendTooltip: string;
    readonly reloadDesktop: string;
    readonly reloadDesktopAria: string;
    readonly openNewTab: string;
    readonly stop: string;
    readonly stopping: string;
    readonly stopTooltip: string;
    readonly launch: string;
    readonly booting: string;
    readonly launchDesktop: string;
    readonly signOut: string;
    readonly resizeAria: string;
    readonly desktopAria: string;
    readonly desktopTitle: string;
    readonly failedToLaunch: string;
    readonly unableToStop: string;
    readonly bootPhases: readonly [string, string, string, string];
    readonly howSteps: readonly [
      { readonly title: string; readonly body: string },
      { readonly title: string; readonly body: string },
      { readonly title: string; readonly body: string },
    ];
  };
  readonly chat: {
    readonly sectionAria: string;
    readonly emptySubtitle: string;
    readonly askPlaceholder: string;
    readonly attachTooltip: string;
    readonly removeAttachmentAria: string;
    readonly uploadingFiles: string;
    readonly uploadFailed: string;
    readonly uploadTooLarge: string;
    readonly uploadTooMany: string;
    readonly modelAria: string;
    readonly stopAria: string;
    readonly launchingDesktop: string;
    readonly modelUnavailable: string;
    readonly couldNotLaunchDesktop: string;
    readonly unableToSubmitAnswer: string;
    readonly unableToCancel: string;
    readonly thinking: string;
    readonly compacting: string;
    readonly waitingOn: (names: string) => string;
    readonly starters: readonly StarterTaskCopy[];
  };
  readonly message: {
    readonly working: string;
    readonly waitingForYou: string;
    readonly worked: (seconds: number | undefined) => string;
    readonly stepsCount: (count: number) => string;
    readonly stepsFailed: (failed: number, total: number) => string;
    readonly needsApproval: string;
    readonly stopped: string;
    readonly failed: string;
    readonly denied: string;
    readonly responseSubmitted: string;
    readonly thinking: string;
    readonly thought: string;
    readonly answerAria: string;
    readonly answerPlaceholder: string;
    readonly answerSubmit: string;
    readonly attachmentFallback: string;
    readonly serviceFallback: string;
    readonly connectService: (name: string) => string;
    readonly serviceConnected: (name: string) => string;
    readonly serviceAuthEnded: (name: string, ending: string) => string;
    readonly codeLabel: string;
    readonly respondedPrefix: string;
    readonly screenshotAlt: string;
  };
  readonly tool: {
    readonly output: string;
    readonly parameters: string;
    readonly result: string;
    readonly error: string;
    readonly exitedWithCode: (code: number) => string;
  };
}

const EN_MESSAGES: Messages = {
  common: {
    languageToggleLabel: "中文",
    languageToggleTooltip: "切换到中文",
    networkError: "Network error.",
    close: "Close",
    done: "Done",
  },
  gate: {
    passwordPlaceholder: "Password",
    continueLabel: "Continue",
    incorrectPassword: "Incorrect password.",
    envPrefix: "Set ",
    envSuffix: " in Vercel environment variables.",
  },
  workspace: {
    homeAria: "eve × Hi0 Home",
    githubTitle: "GitHub",
    githubAria: "GitHub repository",
    howItWorks: "How it works",
    newChat: "New",
    newChatAria: "Start a new chat",
    tabChat: "Chat",
    tabDesktop: "Desktop",
    liveStatus: "Live",
    extendTooltip: "Extend session by 10 minutes",
    reloadDesktop: "Reload desktop",
    reloadDesktopAria: "Reload desktop frame",
    openNewTab: "Open desktop in new tab",
    stop: "Stop",
    stopping: "Stopping",
    stopTooltip: "Stop sandbox",
    launch: "Launch",
    booting: "Booting",
    launchDesktop: "Launch Desktop",
    signOut: "Sign out",
    resizeAria: "Resize split panels",
    desktopAria: "Hi0 desktop",
    desktopTitle: "Hi0 Desktop",
    failedToLaunch: "Failed to launch desktop.",
    unableToStop: "Unable to stop sandbox.",
    bootPhases: [
      "Starting sandbox…",
      "Pulling image…",
      "Booting Wayland…",
      "Connecting…",
    ],
    howSteps: [
      {
        title: "Durable eve agent",
        body: "Orchestrates multi-step tasks with checkpointed turns and connects to your live desktop over dynamic MCP.",
      },
      {
        title: "120 FPS pure Wayland desktop",
        body: "Boots an isolated Debian microVM in Vercel Sandbox running Chromium, VS Code, GIMP, LibreOffice, and Canvas streamed natively via wlandr—no VNC.",
      },
      {
        title: "Instant human takeover",
        body: "Take over with your mouse and keyboard anytime—or step in when eve hands off—then click the top check button to hand control back.",
      },
    ],
  },
  chat: {
    sectionAria: "eve chat",
    emptySubtitle: "Pick an example or describe any task for the live desktop.",
    askPlaceholder: "Ask eve…",
    attachTooltip: "Upload files to desktop (max 4 MB)",
    removeAttachmentAria: "Remove file",
    uploadingFiles: "Uploading files to desktop…",
    uploadFailed: "Failed to upload files to desktop.",
    uploadTooLarge: "Each file must be under 4 MB.",
    uploadTooMany: "Up to 5 files can be attached at once.",
    modelAria: "Model",
    stopAria: "Stop",
    launchingDesktop: "Launching desktop…",
    modelUnavailable: "The model is temporarily unavailable. Please try again.",
    couldNotLaunchDesktop: "Could not launch desktop.",
    unableToSubmitAnswer: "Unable to submit the answer.",
    unableToCancel: "Unable to cancel.",
    thinking: "Thinking",
    compacting: "Compacting",
    waitingOn: (names) => `Waiting on ${names}`,
    starters: [
      {
        id: "vscode-chrome",
        label: "Interactive HTML Animation",
        icon: "code",
        prompt:
          "Use VS Code to create a polished interactive HTML animation demo—pick an eye-catching visual or physics concept and add playful live controls.",
      },
      {
        id: "hn-github",
        label: "HN & GitHub Trending Digest",
        icon: "globe",
        prompt:
          "Browse today's Hacker News and GitHub Trending, pick the most interesting highlights, and put together a clean daily briefing.",
      },
      {
        id: "co-draw",
        label: "Co-draw with eve",
        icon: "draw",
        prompt:
          "Open the drawing canvas and start a fun scene or character sketch—leave open space for me to jump in and add my part, then hand control over and let's wrap it up together.",
      },
      {
        id: "excalidraw-arch",
        label: "Excalidraw Architecture Diagram",
        icon: "diagram",
        prompt:
          "Open Excalidraw and sketch a clean architecture diagram showing how an AI agent controls a live cloud desktop—draw color-coded blocks, labels, and connecting arrows, then export the finished diagram.",
      },
      {
        id: "office-report",
        label: "Office Financial Report",
        icon: "office",
        prompt:
          "Turn the sales data in the workspace into a financial spreadsheet with charts, then compile a clean executive report document.",
      },
    ],
  },
  message: {
    working: "Working",
    waitingForYou: "Waiting for you",
    worked: (seconds) => {
      if (seconds === undefined || seconds < 1) return "Worked";
      return seconds < 60
        ? `Worked for ${seconds}s`
        : `Worked for ${Math.floor(seconds / 60)}m ${seconds % 60}s`;
    },
    stepsCount: (count) => `${count} steps`,
    stepsFailed: (failed, total) => `${failed} of ${total} failed`,
    needsApproval: "Needs approval",
    stopped: "Stopped",
    failed: "Failed",
    denied: "Denied",
    responseSubmitted: "Response submitted",
    thinking: "Thinking",
    thought: "Thought",
    answerAria: "Answer",
    answerPlaceholder: "Type your answer…",
    answerSubmit: "Answer",
    attachmentFallback: "Attachment",
    serviceFallback: "the service",
    connectService: (name) => `Connect ${name}`,
    serviceConnected: (name) => `${name} connected`,
    serviceAuthEnded: (name, ending) => `${name} authorization ${ending}`,
    codeLabel: "Code",
    respondedPrefix: "Responded:",
    screenshotAlt: "Hi0 desktop verification screenshot",
  },
  tool: {
    output: "Output",
    parameters: "Parameters",
    result: "Result",
    error: "Error",
    exitedWithCode: (code) => `Exited with code ${code}`,
  },
};

const ZH_MESSAGES: Messages = {
  common: {
    languageToggleLabel: "EN",
    languageToggleTooltip: "Switch to English",
    networkError: "网络错误，请稍后重试。",
    close: "关闭",
    done: "知道了",
  },
  gate: {
    passwordPlaceholder: "输入访问密码",
    continueLabel: "继续",
    incorrectPassword: "密码错误。",
    envPrefix: "请在 Vercel 环境变量中配置 ",
    envSuffix: "。",
  },
  workspace: {
    homeAria: "eve × Hi0 首页",
    githubTitle: "GitHub 仓库",
    githubAria: "GitHub 仓库",
    howItWorks: "工作原理",
    newChat: "新对话",
    newChatAria: "开始新对话",
    tabChat: "对话",
    tabDesktop: "桌面",
    liveStatus: "运行中",
    extendTooltip: "将沙箱会话延长 10 分钟",
    reloadDesktop: "刷新桌面",
    reloadDesktopAria: "重新加载桌面画面",
    openNewTab: "在新标签打开桌面",
    stop: "停止",
    stopping: "正在停止",
    stopTooltip: "停止沙箱",
    launch: "启动",
    booting: "启动中",
    launchDesktop: "启动桌面",
    signOut: "退出登录",
    resizeAria: "调整分屏宽度",
    desktopAria: "Hi0 桌面",
    desktopTitle: "Hi0 桌面",
    failedToLaunch: "桌面启动失败。",
    unableToStop: "无法停止沙箱。",
    bootPhases: [
      "正在启动沙箱…",
      "正在拉取镜像…",
      "正在启动 Wayland 桌面…",
      "正在连接…",
    ],
    howSteps: [
      {
        title: "持久化 eve Agent",
        body: "以可恢复的回合编排多步骤任务，通过动态 MCP 直接操控实时桌面。",
      },
      {
        title: "120 FPS 纯 Wayland 桌面",
        body: "在 Vercel Sandbox 中启动隔离的 Debian 微虚拟机，预装 Chromium、VS Code、GIMP、LibreOffice 与画板，经 wlandr 原生串流，无需 VNC。",
      },
      {
        title: "随时接管与交回",
        body: "随时直接用鼠标键盘操作桌面，或在 eve 请求协助时介入，完成后点击顶部对勾按钮即可交回控制权。",
      },
    ],
  },
  chat: {
    sectionAria: "eve 对话",
    emptySubtitle: "选一个示例，或直接告诉我你想在桌面上做什么。",
    askPlaceholder: "向 eve 发送指令…",
    attachTooltip: "上传文件到桌面（单个 ≤ 4 MB）",
    removeAttachmentAria: "移除文件",
    uploadingFiles: "正在上传文件到桌面…",
    uploadFailed: "上传文件到桌面失败。",
    uploadTooLarge: "单个文件不能超过 4 MB。",
    uploadTooMany: "单次最多上传 5 个文件。",
    modelAria: "选择模型",
    stopAria: "停止",
    launchingDesktop: "正在启动桌面…",
    modelUnavailable: "模型暂时不可用，请稍后重试。",
    couldNotLaunchDesktop: "无法启动桌面。",
    unableToSubmitAnswer: "无法提交回答。",
    unableToCancel: "无法取消当前任务。",
    thinking: "思考中",
    compacting: "正在整理上下文",
    waitingOn: (names) => `正在等待 ${names}`,
    starters: [
      {
        id: "vscode-chrome",
        label: "VS Code 交互动画",
        icon: "code",
        prompt:
          "用 VS Code 做一个精致的交互式 HTML 动画演示，自由选一个有趣的视觉或物理主题，加上可以实时调节和互动的控件。",
      },
      {
        id: "hn-github",
        label: "HN 与 GitHub Trending 日报",
        icon: "globe",
        prompt:
          "浏览今天的 Hacker News 和 GitHub Trending，挑出最有意思的内容整理成一份简报。",
      },
      {
        id: "co-draw",
        label: "接力绘画",
        icon: "draw",
        prompt:
          "打开画板起一个有趣的场景或角色草图，留出空间让我接手画上我的创意，最后再由你一起润色收尾。",
      },
      {
        id: "excalidraw-arch",
        label: "Excalidraw 架构图绘制",
        icon: "diagram",
        prompt:
          "打开 Excalidraw 画一张清晰的架构图，展示 AI Agent 如何操控云端实时桌面，画好带颜色区分的模块、标注文字和连线箭头，并导出成品图。",
      },
      {
        id: "office-report",
        label: "Office 财报制作",
        icon: "office",
        prompt:
          "根据工作区里的销售数据做一份带图表的财报表格，再整理成一份排版清晰的汇报文档。",
      },
    ],
  },
  message: {
    working: "执行中",
    waitingForYou: "等待你的操作",
    worked: (seconds) => {
      if (seconds === undefined || seconds < 1) return "已完成";
      return seconds < 60
        ? `已完成 · ${seconds} 秒`
        : `已完成 · ${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒`;
    },
    stepsCount: (count) => `${count} 个步骤`,
    stepsFailed: (failed, total) => `${total} 个步骤中有 ${failed} 个失败`,
    needsApproval: "需要确认",
    stopped: "已停止",
    failed: "失败",
    denied: "已拒绝",
    responseSubmitted: "已提交回复",
    thinking: "思考中",
    thought: "思考过程",
    answerAria: "回答",
    answerPlaceholder: "输入你的回答…",
    answerSubmit: "提交",
    attachmentFallback: "附件",
    serviceFallback: "该服务",
    connectService: (name) => `连接 ${name}`,
    serviceConnected: (name) => `已连接 ${name}`,
    serviceAuthEnded: (name, ending) => `${name} 授权${ending}`,
    codeLabel: "验证码",
    respondedPrefix: "已回复：",
    screenshotAlt: "Hi0 桌面校验截图",
  },
  tool: {
    output: "输出",
    parameters: "参数",
    result: "结果",
    error: "错误",
    exitedWithCode: (code) => `退出码 ${code}`,
  },
};

const DICTIONARIES: Record<Locale, Messages> = {
  en: EN_MESSAGES,
  zh: ZH_MESSAGES,
};

export function toHi0Locale(locale: Locale): "en" | "zh-Hans" {
  return locale === "zh" ? "zh-Hans" : "en";
}

interface I18nContextValue {
  readonly locale: Locale;
  readonly m: Messages;
  readonly setLocale: (next: Locale) => void;
  readonly toggleLocale: () => void;
}

const I18nContext = createContext<I18nContextValue>({
  locale: "en",
  m: EN_MESSAGES,
  setLocale: () => undefined,
  toggleLocale: () => undefined,
});

function detectInitialClientLocale(): Locale {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "en" || stored === "zh") return stored;
  } catch {
    // Ignore restricted storage environments.
  }
  const navLang = navigator.language?.toLowerCase() ?? "";
  return navLang.startsWith("zh") ? "zh" : "en";
}

export function I18nProvider({ children }: { readonly children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    const detected = detectInitialClientLocale();
    setLocaleState(detected);
    document.documentElement.lang = toHi0Locale(detected);
    writeLocaleCookie(detected);
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    document.documentElement.lang = toHi0Locale(next);
    writeLocaleCookie(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors.
    }
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => {
      const next: Locale = prev === "zh" ? "en" : "zh";
      document.documentElement.lang = toHi0Locale(next);
      writeLocaleCookie(next);
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      m: DICTIONARIES[locale],
      setLocale,
      toggleLocale,
    }),
    [locale, setLocale, toggleLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
