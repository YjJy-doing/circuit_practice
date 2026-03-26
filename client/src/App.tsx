import { FormEvent, useEffect, useMemo, useState } from "react";
import { AxiosError } from "axios";
import ReactMarkdown from "react-markdown";
import { apiClient, clearToken, getToken, setToken } from "./lib/api";
import {
  ApiResponse,
  AuthPayload,
  AuthUser,
  CaptchaPayload,
  ProfilePayload,
  QuestionDetailPayload,
  QuestionListItem,
  QuestionListPayload,
  SubmissionPayload,
  UserStatus
} from "./types/api";

type Mode = "login" | "register";
type ViewTab = "practice" | "profile";
type ToastType = "success" | "error";

const statusLabel: Record<UserStatus, string> = {
  unstarted: "未开始",
  passed: "已通过",
  attempted: "尝试过未通过"
};

const statusStyle: Record<UserStatus, string> = {
  unstarted: "bg-slate-700/60 text-slate-200",
  passed: "bg-emerald-500/20 text-emerald-300",
  attempted: "bg-amber-500/20 text-amber-300"
};

const difficultyLabel = {
  easy: "简单",
  medium: "中等",
  hard: "困难"
} as const;

const difficultyStyle = {
  easy: "text-emerald-300",
  medium: "text-amber-300",
  hard: "text-rose-300"
} as const;

const categoryLabel = {
  embedded: "嵌入式",
  circuit: "电路",
  mixed: "混合"
} as const;

const usernameRule = /^[A-Za-z0-9_]{3,20}$/;
const passwordRule = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

function App() {
  const [mode, setMode] = useState<Mode>("login");
  const [activeTab, setActiveTab] = useState<ViewTab>("practice");

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [captchaId, setCaptchaId] = useState("");
  const [captchaQuestion, setCaptchaQuestion] = useState("");
  const [captchaAnswer, setCaptchaAnswer] = useState("");

  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState<{ text: string; type: ToastType } | null>(null);

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  const [questions, setQuestions] = useState<QuestionListItem[]>([]);
  const [selectedQuestionId, setSelectedQuestionId] = useState<number | null>(null);
  const [selectedQuestion, setSelectedQuestion] = useState<QuestionDetailPayload | null>(null);

  const [listLoading, setListLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [submitLoading, setSubmitLoading] = useState(false);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [categoryFilter, setCategoryFilter] = useState<"all" | "embedded" | "circuit" | "mixed">("all");
  const [difficultyFilter, setDifficultyFilter] = useState<"all" | "easy" | "medium" | "hard">("all");
  const [searchText, setSearchText] = useState("");
  const [searchInput, setSearchInput] = useState("");

  const [textAnswer, setTextAnswer] = useState("");
  const [singleChoiceAnswer, setSingleChoiceAnswer] = useState<number | null>(null);
  const [multiChoiceAnswer, setMultiChoiceAnswer] = useState<number[]>([]);

  const [profile, setProfile] = useState<ProfilePayload | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const passwordTips = useMemo(
    () => ({
      validLength: password.length >= 8,
      validCharMix: /[A-Za-z]/.test(password) && /\d/.test(password)
    }),
    [password]
  );

  const showPasswordRule = mode === "register";
  const canSubmitAuthForm =
    username.length > 0 &&
    password.length > 0 &&
    (mode === "login" || (captchaAnswer.length > 0 && captchaId.length > 0));

  function pushToast(text: string, type: ToastType) {
    setToast({ text, type });
  }

  function setFeedback(text: string, error = false) {
    setMessage(text);
    setIsError(error);
  }

  function normalizeApiError(error: unknown) {
    const axiosError = error as AxiosError<ApiResponse<unknown>>;
    return axiosError.response?.data?.message ?? "请求失败，请稍后重试";
  }

  async function fetchCaptcha() {
    try {
      const response = await apiClient.get<ApiResponse<CaptchaPayload>>("/auth/captcha");
      if (response.data.success && response.data.data) {
        setCaptchaId(response.data.data.captchaId);
        setCaptchaQuestion(response.data.data.question);
      }
    } catch {
      setFeedback("验证码加载失败，请稍后重试", true);
    }
  }

  async function fetchCurrentUser() {
    if (!getToken()) {
      return;
    }

    try {
      const response = await apiClient.get<ApiResponse<AuthUser>>("/auth/me");
      if (response.data.success && response.data.data) {
        setCurrentUser(response.data.data);
      }
    } catch {
      clearToken();
      setCurrentUser(null);
    }
  }

  async function fetchQuestionList(nextPage = page) {
    if (!currentUser) {
      return;
    }

    setListLoading(true);
    try {
      const response = await apiClient.get<ApiResponse<QuestionListPayload>>("/questions", {
        params: {
          page: nextPage,
          pageSize: 10,
          category: categoryFilter,
          difficulty: difficultyFilter,
          search: searchText
        }
      });

      if (response.data.success && response.data.data) {
        const payload = response.data.data;
        setQuestions(payload.items);
        setPage(payload.pagination.page);
        setTotalPages(payload.pagination.totalPages);

        if (payload.items.length === 0) {
          setSelectedQuestionId(null);
          setSelectedQuestion(null);
          return;
        }

        const hasCurrent = selectedQuestionId
          ? payload.items.some((item) => item.id === selectedQuestionId)
          : false;

        if (!hasCurrent) {
          setSelectedQuestionId(payload.items[0].id);
        }
      }
    } catch (error) {
      setFeedback(normalizeApiError(error), true);
    } finally {
      setListLoading(false);
    }
  }

  async function fetchQuestionDetail(questionId: number) {
    setDetailLoading(true);
    try {
      const response = await apiClient.get<ApiResponse<QuestionDetailPayload>>(`/questions/${questionId}`);
      if (response.data.success && response.data.data) {
        setSelectedQuestion(response.data.data);
      }
    } catch (error) {
      setFeedback(normalizeApiError(error), true);
      setSelectedQuestion(null);
    } finally {
      setDetailLoading(false);
    }
  }

  async function fetchProfile() {
    if (!currentUser) {
      return;
    }

    setProfileLoading(true);
    try {
      const response = await apiClient.get<ApiResponse<ProfilePayload>>("/users/me/profile");
      if (response.data.success && response.data.data) {
        setProfile(response.data.data);
      }
    } catch (error) {
      setFeedback(normalizeApiError(error), true);
    } finally {
      setProfileLoading(false);
    }
  }

  function buildAnswerPayload() {
    if (!selectedQuestion) {
      return null;
    }

    if (selectedQuestion.answerType === "text") {
      const answer = textAnswer.trim();
      if (!answer) {
        return null;
      }
      return answer;
    }

    if (selectedQuestion.answerType === "single_choice") {
      if (singleChoiceAnswer === null) {
        return null;
      }
      return singleChoiceAnswer;
    }

    if (multiChoiceAnswer.length === 0) {
      return null;
    }

    return [...multiChoiceAnswer].sort((a, b) => a - b);
  }

  async function submitAnswer() {
    if (!selectedQuestion) {
      return;
    }

    const payloadAnswer = buildAnswerPayload();
    if (payloadAnswer === null) {
      pushToast("请先填写或选择答案", "error");
      return;
    }

    setSubmitLoading(true);
    try {
      const response = await apiClient.post<ApiResponse<SubmissionPayload>>(
        `/questions/${selectedQuestion.id}/submit`,
        {
          answer: payloadAnswer
        }
      );

      if (response.data.success && response.data.data) {
        const { isCorrect, userStatus } = response.data.data;

        pushToast(isCorrect ? "回答正确" : "回答错误", isCorrect ? "success" : "error");

        setSelectedQuestion((prev) => (prev ? { ...prev, userStatus } : prev));
        setQuestions((prev) =>
          prev.map((item) => (item.id === selectedQuestion.id ? { ...item, userStatus } : item))
        );

        await fetchProfile();
      }
    } catch (error) {
      pushToast(normalizeApiError(error), "error");
    } finally {
      setSubmitLoading(false);
    }
  }

  async function onSubmitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canSubmitAuthForm) {
      return;
    }

    if (!usernameRule.test(username)) {
      setFeedback("用户名需为 3~20 位字母、数字或下划线", true);
      return;
    }

    if (!passwordRule.test(password)) {
      setFeedback("密码至少 8 位，且需包含字母和数字", true);
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === "register") {
        const response = await apiClient.post<ApiResponse<AuthPayload>>("/auth/register", {
          username,
          password,
          captchaId,
          answer: captchaAnswer
        });

        if (response.data.success && response.data.data) {
          setToken(response.data.data.token);
          setCurrentUser(response.data.data.user);
          setFeedback("注册成功，已自动登录");
          pushToast("注册成功", "success");
        }
      } else {
        const response = await apiClient.post<ApiResponse<AuthPayload>>("/auth/login", {
          username,
          password
        });

        if (response.data.success && response.data.data) {
          setToken(response.data.data.token);
          setCurrentUser(response.data.data.user);
          setFeedback("登录成功");
          pushToast("登录成功", "success");
        }
      }
    } catch (error) {
      setFeedback(normalizeApiError(error), true);
      pushToast(normalizeApiError(error), "error");
      if (mode === "register") {
        setCaptchaAnswer("");
        await fetchCaptcha();
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function onModeChange(nextMode: Mode) {
    setMode(nextMode);
    setMessage("");
    setIsError(false);
    setCaptchaAnswer("");
  }

  function logout() {
    clearToken();
    setCurrentUser(null);
    setActiveTab("practice");
    setFeedback("已退出登录");
    setQuestions([]);
    setSelectedQuestionId(null);
    setSelectedQuestion(null);
    setProfile(null);
    setPage(1);
    setTotalPages(1);
  }

  function toggleMultiChoice(index: number) {
    setMultiChoiceAnswer((prev) => {
      if (prev.includes(index)) {
        return prev.filter((item) => item !== index);
      }
      return [...prev, index].sort((a, b) => a - b);
    });
  }

  useEffect(() => {
    void fetchCurrentUser();
  }, []);

  useEffect(() => {
    if (!currentUser) {
      return;
    }
    void fetchQuestionList(1);
    void fetchProfile();
  }, [currentUser, categoryFilter, difficultyFilter, searchText]);

  useEffect(() => {
    if (!currentUser || !selectedQuestionId) {
      return;
    }
    void fetchQuestionDetail(selectedQuestionId);
  }, [currentUser, selectedQuestionId]);

  useEffect(() => {
    if (!selectedQuestion) {
      return;
    }
    setTextAnswer("");
    setSingleChoiceAnswer(null);
    setMultiChoiceAnswer([]);
  }, [selectedQuestion?.id]);

  useEffect(() => {
    if (mode === "register") {
      void fetchCaptcha();
    }
  }, [mode]);

  useEffect(() => {
    if (!toast) {
      return;
    }
    const timer = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(timer);
  }, [toast]);

  if (currentUser) {
    return (
      <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_#1f2530_0%,_#0f1115_45%,_#090a0d_100%)] text-slate-100 md:h-screen md:overflow-hidden">
        <div className="mx-auto flex max-w-[1400px] flex-col p-4 md:h-screen md:p-6">
          <header className="mb-4 rounded-2xl border border-border bg-panel/90 px-4 py-4 backdrop-blur md:px-5">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-accent">Circuit Practice</p>
                <h1 className="mt-2 text-xl font-semibold md:text-2xl">欢迎，{currentUser.username}</h1>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className={`rounded-lg border px-3 py-2 text-sm transition ${
                    activeTab === "practice"
                      ? "border-accent bg-accent text-slate-900"
                      : "border-border text-slate-200 hover:bg-white/10"
                  }`}
                  onClick={() => setActiveTab("practice")}
                >
                  题库练习
                </button>
                <button
                  type="button"
                  className={`rounded-lg border px-3 py-2 text-sm transition ${
                    activeTab === "profile"
                      ? "border-accent bg-accent text-slate-900"
                      : "border-border text-slate-200 hover:bg-white/10"
                  }`}
                  onClick={() => {
                    setActiveTab("profile");
                    void fetchProfile();
                  }}
                >
                  个人中心
                </button>
                <button
                  type="button"
                  className="rounded-lg bg-slate-200 px-4 py-2 text-sm font-medium text-slate-900 transition hover:bg-white"
                  onClick={logout}
                >
                  退出登录
                </button>
              </div>
            </div>
            {message ? (
              <p className={`mt-3 text-sm ${isError ? "text-danger" : "text-success"}`}>{message}</p>
            ) : null}
          </header>

          {activeTab === "practice" ? (
            <div className="grid flex-1 gap-4 md:min-h-0 md:grid-cols-[420px_minmax(0,1fr)]">
              <aside className="flex min-h-[420px] flex-col rounded-2xl border border-border bg-panel md:min-h-0">
                <div className="space-y-3 border-b border-border p-4">
                  <input
                    className="w-full rounded-lg border border-border bg-black/20 px-3 py-2 text-sm text-white outline-none transition focus:border-accent"
                    value={searchInput}
                    onChange={(event) => setSearchInput(event.target.value)}
                    placeholder="按标题搜索题目"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      className="rounded-lg border border-border bg-black/20 px-2 py-2 text-sm outline-none focus:border-accent"
                      value={categoryFilter}
                      onChange={(event) => {
                        setCategoryFilter(event.target.value as "all" | "embedded" | "circuit" | "mixed");
                        setPage(1);
                      }}
                    >
                      <option value="all">全部领域</option>
                      <option value="embedded">嵌入式</option>
                      <option value="circuit">电路</option>
                      <option value="mixed">混合</option>
                    </select>
                    <select
                      className="rounded-lg border border-border bg-black/20 px-2 py-2 text-sm outline-none focus:border-accent"
                      value={difficultyFilter}
                      onChange={(event) => {
                        setDifficultyFilter(event.target.value as "all" | "easy" | "medium" | "hard");
                        setPage(1);
                      }}
                    >
                      <option value="all">全部难度</option>
                      <option value="easy">简单</option>
                      <option value="medium">中等</option>
                      <option value="hard">困难</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-slate-900 transition hover:brightness-110"
                      onClick={() => {
                        setSearchText(searchInput.trim());
                        setPage(1);
                      }}
                    >
                      搜索
                    </button>
                    <button
                      type="button"
                      className="rounded-lg border border-border px-4 py-2 text-sm text-slate-200 transition hover:bg-white/10"
                      onClick={() => void fetchQuestionList(page)}
                    >
                      刷新
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-2">
                  {listLoading ? (
                    <p className="px-3 py-4 text-sm text-slate-300">题目加载中...</p>
                  ) : questions.length === 0 ? (
                    <p className="px-3 py-4 text-sm text-slate-300">暂无匹配题目</p>
                  ) : (
                    <ul className="space-y-2">
                      {questions.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => setSelectedQuestionId(item.id)}
                            className={`w-full rounded-xl border p-3 text-left transition ${
                              selectedQuestionId === item.id
                                ? "border-accent bg-black/20"
                                : "border-border bg-transparent hover:bg-white/5"
                            }`}
                          >
                            <p className="text-xs text-slate-400">#{item.id}</p>
                            <p className="mt-1 line-clamp-2 text-sm font-medium">{item.title}</p>
                            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                              <span className={difficultyStyle[item.difficulty]}>
                                {difficultyLabel[item.difficulty]}
                              </span>
                              <span className="text-slate-400">{categoryLabel[item.category]}</span>
                              <span className={`rounded-full px-2 py-0.5 ${statusStyle[item.userStatus]}`}>
                                {statusLabel[item.userStatus]}
                              </span>
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-border p-3 text-sm text-slate-300">
                  <button
                    type="button"
                    className="rounded-md border border-border px-3 py-1 transition hover:bg-white/10 disabled:opacity-40"
                    disabled={page <= 1 || listLoading}
                    onClick={() => void fetchQuestionList(page - 1)}
                  >
                    上一页
                  </button>
                  <span>
                    第 {page} / {totalPages} 页
                  </span>
                  <button
                    type="button"
                    className="rounded-md border border-border px-3 py-1 transition hover:bg-white/10 disabled:opacity-40"
                    disabled={page >= totalPages || listLoading}
                    onClick={() => void fetchQuestionList(page + 1)}
                  >
                    下一页
                  </button>
                </div>
              </aside>

              <main className="min-h-[420px] rounded-2xl border border-border bg-panel p-5 md:min-h-0 md:overflow-y-auto">
                {detailLoading ? (
                  <p className="text-sm text-slate-300">详情加载中...</p>
                ) : !selectedQuestion ? (
                  <p className="text-sm text-slate-300">请选择左侧题目查看详情。</p>
                ) : (
                  <article>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-full bg-slate-700/60 px-2 py-1 text-slate-200">
                        ID {selectedQuestion.id}
                      </span>
                      <span className={`rounded-full px-2 py-1 ${statusStyle[selectedQuestion.userStatus]}`}>
                        {statusLabel[selectedQuestion.userStatus]}
                      </span>
                      <span className={difficultyStyle[selectedQuestion.difficulty]}>
                        {difficultyLabel[selectedQuestion.difficulty]}
                      </span>
                      <span className="text-slate-400">{categoryLabel[selectedQuestion.category]}</span>
                    </div>

                    <h2 className="mt-3 text-2xl font-semibold leading-tight">{selectedQuestion.title}</h2>

                    <div className="prose prose-invert mt-5 max-w-none prose-p:text-slate-200 prose-strong:text-white prose-li:text-slate-200">
                      <ReactMarkdown>{selectedQuestion.content}</ReactMarkdown>
                    </div>

                    <section className="mt-6 rounded-xl border border-border bg-black/15 p-4">
                      <h3 className="text-sm font-medium text-slate-100">答题区域</h3>
                      <p className="mt-2 text-xs text-slate-400">
                        题型：
                        {selectedQuestion.answerType === "text"
                          ? "简答题"
                          : selectedQuestion.answerType === "single_choice"
                            ? "单选题"
                            : "多选题"}
                      </p>

                      {selectedQuestion.answerType === "text" ? (
                        <textarea
                          className="mt-3 h-36 w-full rounded-lg border border-border bg-black/20 p-3 text-sm text-white outline-none transition focus:border-accent"
                          placeholder="请输入你的答案"
                          value={textAnswer}
                          onChange={(event) => setTextAnswer(event.target.value)}
                        />
                      ) : (
                        <div className="mt-3 space-y-2">
                          {(selectedQuestion.options ?? []).map((option, index) => (
                            <label
                              key={`${selectedQuestion.id}-${index}`}
                              className="flex items-start gap-2 rounded-lg border border-border bg-black/10 px-3 py-2 text-sm text-slate-200"
                            >
                              <input
                                type={selectedQuestion.answerType === "single_choice" ? "radio" : "checkbox"}
                                name={`answer-${selectedQuestion.id}`}
                                checked={
                                  selectedQuestion.answerType === "single_choice"
                                    ? singleChoiceAnswer === index
                                    : multiChoiceAnswer.includes(index)
                                }
                                onChange={() => {
                                  if (selectedQuestion.answerType === "single_choice") {
                                    setSingleChoiceAnswer(index);
                                  } else {
                                    toggleMultiChoice(index);
                                  }
                                }}
                              />
                              <span>{option}</span>
                            </label>
                          ))}
                        </div>
                      )}

                      <button
                        type="button"
                        className="mt-4 rounded-lg bg-accent px-5 py-2 text-sm font-medium text-slate-900 transition hover:brightness-110 disabled:opacity-50"
                        onClick={() => void submitAnswer()}
                        disabled={submitLoading}
                      >
                        {submitLoading ? "提交中..." : "提交答案"}
                      </button>
                    </section>
                  </article>
                )}
              </main>
            </div>
          ) : (
            <section className="rounded-2xl border border-border bg-panel p-5">
              {profileLoading ? (
                <p className="text-sm text-slate-300">个人数据加载中...</p>
              ) : !profile ? (
                <p className="text-sm text-slate-300">暂无个人数据</p>
              ) : (
                <div className="space-y-5">
                  <div className="grid gap-3 md:grid-cols-4">
                    <div className="rounded-xl border border-border bg-black/15 p-4">
                      <p className="text-xs text-slate-400">用户名</p>
                      <p className="mt-2 text-lg font-semibold">{profile.username}</p>
                    </div>
                    <div className="rounded-xl border border-border bg-black/15 p-4">
                      <p className="text-xs text-slate-400">总提交次数</p>
                      <p className="mt-2 text-lg font-semibold">{profile.totalSubmissions}</p>
                    </div>
                    <div className="rounded-xl border border-border bg-black/15 p-4">
                      <p className="text-xs text-slate-400">通过题目数</p>
                      <p className="mt-2 text-lg font-semibold">{profile.passedQuestions}</p>
                    </div>
                    <div className="rounded-xl border border-border bg-black/15 p-4">
                      <p className="text-xs text-slate-400">通过率</p>
                      <p className="mt-2 text-lg font-semibold">{profile.passRate}%</p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-black/10 p-4">
                    <p className="text-sm font-medium text-slate-100">最近 5 次提交</p>
                    {profile.recentSubmissions.length === 0 ? (
                      <p className="mt-3 text-sm text-slate-400">暂无提交记录</p>
                    ) : (
                      <ul className="mt-3 space-y-2">
                        {profile.recentSubmissions.map((item) => (
                          <li
                            key={item.id}
                            className="flex flex-col gap-1 rounded-lg border border-border bg-black/15 px-3 py-2 md:flex-row md:items-center md:justify-between"
                          >
                            <span className="text-sm text-slate-200">#{item.questionId} {item.questionTitle}</span>
                            <div className="flex items-center gap-2 text-xs">
                              <span className={item.isCorrect ? "text-emerald-300" : "text-amber-300"}>
                                {item.isCorrect ? "正确" : "错误"}
                              </span>
                              <span className="text-slate-400">{new Date(item.submittedAt).toLocaleString()}</span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        {toast ? (
          <div className="fixed right-4 top-4 z-50">
            <div
              className={`rounded-lg border px-4 py-3 text-sm shadow-xl ${
                toast.type === "success"
                  ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-100"
                  : "border-rose-400/40 bg-rose-500/20 text-rose-100"
              }`}
            >
              {toast.text}
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_#202838_0%,_#0f1115_45%,_#08090b_100%)] text-slate-100">
      <div className="mx-auto grid min-h-screen max-w-6xl items-center gap-6 p-6 md:grid-cols-2 md:p-10">
        <section className="rounded-3xl border border-border bg-panel/80 p-6 backdrop-blur md:p-8">
          <p className="text-xs uppercase tracking-[0.35em] text-accent">Circuit Practice</p>
          <h1 className="mt-4 text-3xl font-semibold leading-tight">嵌入式与电路知识刷题平台</h1>
          <p className="mt-4 text-slate-300">
            已支持注册登录、验证码、做题、判题、个人中心与提交历史统计。
          </p>
          <div className="mt-6 rounded-xl border border-border bg-black/15 p-4 text-sm text-slate-300">
            用户名规则：3~20 位，字母/数字/下划线。
            <br />
            密码规则：至少 8 位，必须包含字母与数字。
          </div>
        </section>

        <section className="rounded-3xl border border-border bg-panel p-6 shadow-2xl md:p-8">
          <div className="mb-6 flex rounded-xl border border-border p-1">
            <button
              type="button"
              className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${
                mode === "login" ? "bg-accent text-slate-900" : "text-slate-300 hover:text-white"
              }`}
              onClick={() => onModeChange("login")}
            >
              登录
            </button>
            <button
              type="button"
              className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${
                mode === "register" ? "bg-accent text-slate-900" : "text-slate-300 hover:text-white"
              }`}
              onClick={() => onModeChange("register")}
            >
              注册
            </button>
          </div>

          <form className="space-y-4" onSubmit={(event) => void onSubmitAuth(event)}>
            <label className="block">
              <span className="mb-2 block text-sm text-slate-300">用户名</span>
              <input
                className="w-full rounded-lg border border-border bg-black/20 px-3 py-2 text-sm text-white outline-none transition focus:border-accent"
                value={username}
                onChange={(event) => setUsername(event.target.value.trim())}
                placeholder="例如: embedded_learner"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-slate-300">密码</span>
              <input
                type="password"
                className="w-full rounded-lg border border-border bg-black/20 px-3 py-2 text-sm text-white outline-none transition focus:border-accent"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="请输入密码"
              />
            </label>

            {showPasswordRule ? (
              <div className="rounded-lg border border-border bg-black/10 p-3 text-xs text-slate-300">
                <p className={passwordTips.validLength ? "text-success" : "text-slate-300"}>至少 8 位</p>
                <p className={passwordTips.validCharMix ? "text-success" : "text-slate-300"}>包含字母与数字</p>
              </div>
            ) : null}

            {mode === "register" ? (
              <div className="rounded-lg border border-border bg-black/10 p-3">
                <p className="text-sm text-slate-300">验证码：{captchaQuestion || "加载中..."}</p>
                <div className="mt-3 flex gap-2">
                  <input
                    className="flex-1 rounded-lg border border-border bg-black/20 px-3 py-2 text-sm text-white outline-none transition focus:border-accent"
                    value={captchaAnswer}
                    onChange={(event) => setCaptchaAnswer(event.target.value.trim())}
                    placeholder="输入结果"
                  />
                  <button
                    type="button"
                    className="rounded-lg border border-border px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10"
                    onClick={() => void fetchCaptcha()}
                  >
                    刷新
                  </button>
                </div>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={!canSubmitAuthForm || isSubmitting}
              className="w-full rounded-lg bg-accent px-4 py-2 font-medium text-slate-900 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isSubmitting ? "提交中..." : mode === "register" ? "注册并登录" : "登录"}
            </button>
          </form>

          {message ? (
            <p className={`mt-4 text-sm ${isError ? "text-danger" : "text-success"}`}>{message}</p>
          ) : null}
        </section>
      </div>

      {toast ? (
        <div className="fixed right-4 top-4 z-50">
          <div
            className={`rounded-lg border px-4 py-3 text-sm shadow-xl ${
              toast.type === "success"
                ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-100"
                : "border-rose-400/40 bg-rose-500/20 text-rose-100"
            }`}
          >
            {toast.text}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default App;
