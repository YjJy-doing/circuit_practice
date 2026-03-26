import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import { apiClient, clearToken, getToken, setToken } from "./lib/api";
const statusLabel = {
    unstarted: "未开始",
    passed: "已通过",
    attempted: "尝试过未通过"
};
const statusStyle = {
    unstarted: "bg-slate-700/60 text-slate-200",
    passed: "bg-emerald-500/20 text-emerald-300",
    attempted: "bg-amber-500/20 text-amber-300"
};
const difficultyLabel = {
    easy: "简单",
    medium: "中等",
    hard: "困难"
};
const difficultyStyle = {
    easy: "text-emerald-300",
    medium: "text-amber-300",
    hard: "text-rose-300"
};
const categoryLabel = {
    embedded: "嵌入式",
    circuit: "电路",
    mixed: "混合"
};
const usernameRule = /^[A-Za-z0-9_]{3,20}$/;
const passwordRule = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
function App() {
    const [mode, setMode] = useState("login");
    const [activeTab, setActiveTab] = useState("practice");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [captchaId, setCaptchaId] = useState("");
    const [captchaQuestion, setCaptchaQuestion] = useState("");
    const [captchaAnswer, setCaptchaAnswer] = useState("");
    const [message, setMessage] = useState("");
    const [isError, setIsError] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [toast, setToast] = useState(null);
    const [currentUser, setCurrentUser] = useState(null);
    const [questions, setQuestions] = useState([]);
    const [selectedQuestionId, setSelectedQuestionId] = useState(null);
    const [selectedQuestion, setSelectedQuestion] = useState(null);
    const [listLoading, setListLoading] = useState(false);
    const [detailLoading, setDetailLoading] = useState(false);
    const [submitLoading, setSubmitLoading] = useState(false);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [categoryFilter, setCategoryFilter] = useState("all");
    const [difficultyFilter, setDifficultyFilter] = useState("all");
    const [searchText, setSearchText] = useState("");
    const [searchInput, setSearchInput] = useState("");
    const [textAnswer, setTextAnswer] = useState("");
    const [singleChoiceAnswer, setSingleChoiceAnswer] = useState(null);
    const [multiChoiceAnswer, setMultiChoiceAnswer] = useState([]);
    const [profile, setProfile] = useState(null);
    const [profileLoading, setProfileLoading] = useState(false);
    const passwordTips = useMemo(() => ({
        validLength: password.length >= 8,
        validCharMix: /[A-Za-z]/.test(password) && /\d/.test(password)
    }), [password]);
    const showPasswordRule = mode === "register";
    const canSubmitAuthForm = username.length > 0 &&
        password.length > 0 &&
        (mode === "login" || (captchaAnswer.length > 0 && captchaId.length > 0));
    function pushToast(text, type) {
        setToast({ text, type });
    }
    function setFeedback(text, error = false) {
        setMessage(text);
        setIsError(error);
    }
    function normalizeApiError(error) {
        const axiosError = error;
        return axiosError.response?.data?.message ?? "请求失败，请稍后重试";
    }
    async function fetchCaptcha() {
        try {
            const response = await apiClient.get("/auth/captcha");
            if (response.data.success && response.data.data) {
                setCaptchaId(response.data.data.captchaId);
                setCaptchaQuestion(response.data.data.question);
            }
        }
        catch {
            setFeedback("验证码加载失败，请稍后重试", true);
        }
    }
    async function fetchCurrentUser() {
        if (!getToken()) {
            return;
        }
        try {
            const response = await apiClient.get("/auth/me");
            if (response.data.success && response.data.data) {
                setCurrentUser(response.data.data);
            }
        }
        catch {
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
            const response = await apiClient.get("/questions", {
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
        }
        catch (error) {
            setFeedback(normalizeApiError(error), true);
        }
        finally {
            setListLoading(false);
        }
    }
    async function fetchQuestionDetail(questionId) {
        setDetailLoading(true);
        try {
            const response = await apiClient.get(`/questions/${questionId}`);
            if (response.data.success && response.data.data) {
                setSelectedQuestion(response.data.data);
            }
        }
        catch (error) {
            setFeedback(normalizeApiError(error), true);
            setSelectedQuestion(null);
        }
        finally {
            setDetailLoading(false);
        }
    }
    async function fetchProfile() {
        if (!currentUser) {
            return;
        }
        setProfileLoading(true);
        try {
            const response = await apiClient.get("/users/me/profile");
            if (response.data.success && response.data.data) {
                setProfile(response.data.data);
            }
        }
        catch (error) {
            setFeedback(normalizeApiError(error), true);
        }
        finally {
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
            const response = await apiClient.post(`/questions/${selectedQuestion.id}/submit`, {
                answer: payloadAnswer
            });
            if (response.data.success && response.data.data) {
                const { isCorrect, userStatus } = response.data.data;
                pushToast(isCorrect ? "回答正确" : "回答错误", isCorrect ? "success" : "error");
                setSelectedQuestion((prev) => (prev ? { ...prev, userStatus } : prev));
                setQuestions((prev) => prev.map((item) => (item.id === selectedQuestion.id ? { ...item, userStatus } : item)));
                await fetchProfile();
            }
        }
        catch (error) {
            pushToast(normalizeApiError(error), "error");
        }
        finally {
            setSubmitLoading(false);
        }
    }
    async function onSubmitAuth(event) {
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
                const response = await apiClient.post("/auth/register", {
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
            }
            else {
                const response = await apiClient.post("/auth/login", {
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
        }
        catch (error) {
            setFeedback(normalizeApiError(error), true);
            pushToast(normalizeApiError(error), "error");
            if (mode === "register") {
                setCaptchaAnswer("");
                await fetchCaptcha();
            }
        }
        finally {
            setIsSubmitting(false);
        }
    }
    function onModeChange(nextMode) {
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
    function toggleMultiChoice(index) {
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
        return (_jsxs("div", { className: "min-h-screen bg-[radial-gradient(circle_at_top_left,_#1f2530_0%,_#0f1115_45%,_#090a0d_100%)] text-slate-100 md:h-screen md:overflow-hidden", children: [_jsxs("div", { className: "mx-auto flex max-w-[1400px] flex-col p-4 md:h-screen md:p-6", children: [_jsxs("header", { className: "mb-4 rounded-2xl border border-border bg-panel/90 px-4 py-4 backdrop-blur md:px-5", children: [_jsxs("div", { className: "flex flex-col gap-3 md:flex-row md:items-center md:justify-between", children: [_jsxs("div", { children: [_jsx("p", { className: "text-xs uppercase tracking-[0.3em] text-accent", children: "Circuit Practice" }), _jsxs("h1", { className: "mt-2 text-xl font-semibold md:text-2xl", children: ["\u6B22\u8FCE\uFF0C", currentUser.username] })] }), _jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [_jsx("button", { type: "button", className: `rounded-lg border px-3 py-2 text-sm transition ${activeTab === "practice"
                                                        ? "border-accent bg-accent text-slate-900"
                                                        : "border-border text-slate-200 hover:bg-white/10"}`, onClick: () => setActiveTab("practice"), children: "\u9898\u5E93\u7EC3\u4E60" }), _jsx("button", { type: "button", className: `rounded-lg border px-3 py-2 text-sm transition ${activeTab === "profile"
                                                        ? "border-accent bg-accent text-slate-900"
                                                        : "border-border text-slate-200 hover:bg-white/10"}`, onClick: () => {
                                                        setActiveTab("profile");
                                                        void fetchProfile();
                                                    }, children: "\u4E2A\u4EBA\u4E2D\u5FC3" }), _jsx("button", { type: "button", className: "rounded-lg bg-slate-200 px-4 py-2 text-sm font-medium text-slate-900 transition hover:bg-white", onClick: logout, children: "\u9000\u51FA\u767B\u5F55" })] })] }), message ? (_jsx("p", { className: `mt-3 text-sm ${isError ? "text-danger" : "text-success"}`, children: message })) : null] }), activeTab === "practice" ? (_jsxs("div", { className: "grid flex-1 gap-4 md:min-h-0 md:grid-cols-[420px_minmax(0,1fr)]", children: [_jsxs("aside", { className: "flex min-h-[420px] flex-col rounded-2xl border border-border bg-panel md:min-h-0", children: [_jsxs("div", { className: "space-y-3 border-b border-border p-4", children: [_jsx("input", { className: "w-full rounded-lg border border-border bg-black/20 px-3 py-2 text-sm text-white outline-none transition focus:border-accent", value: searchInput, onChange: (event) => setSearchInput(event.target.value), placeholder: "\u6309\u6807\u9898\u641C\u7D22\u9898\u76EE" }), _jsxs("div", { className: "grid grid-cols-2 gap-2", children: [_jsxs("select", { className: "rounded-lg border border-border bg-black/20 px-2 py-2 text-sm outline-none focus:border-accent", value: categoryFilter, onChange: (event) => {
                                                                setCategoryFilter(event.target.value);
                                                                setPage(1);
                                                            }, children: [_jsx("option", { value: "all", children: "\u5168\u90E8\u9886\u57DF" }), _jsx("option", { value: "embedded", children: "\u5D4C\u5165\u5F0F" }), _jsx("option", { value: "circuit", children: "\u7535\u8DEF" }), _jsx("option", { value: "mixed", children: "\u6DF7\u5408" })] }), _jsxs("select", { className: "rounded-lg border border-border bg-black/20 px-2 py-2 text-sm outline-none focus:border-accent", value: difficultyFilter, onChange: (event) => {
                                                                setDifficultyFilter(event.target.value);
                                                                setPage(1);
                                                            }, children: [_jsx("option", { value: "all", children: "\u5168\u90E8\u96BE\u5EA6" }), _jsx("option", { value: "easy", children: "\u7B80\u5355" }), _jsx("option", { value: "medium", children: "\u4E2D\u7B49" }), _jsx("option", { value: "hard", children: "\u56F0\u96BE" })] })] }), _jsxs("div", { className: "grid grid-cols-2 gap-2", children: [_jsx("button", { type: "button", className: "rounded-lg bg-accent px-4 py-2 text-sm font-medium text-slate-900 transition hover:brightness-110", onClick: () => {
                                                                setSearchText(searchInput.trim());
                                                                setPage(1);
                                                            }, children: "\u641C\u7D22" }), _jsx("button", { type: "button", className: "rounded-lg border border-border px-4 py-2 text-sm text-slate-200 transition hover:bg-white/10", onClick: () => void fetchQuestionList(page), children: "\u5237\u65B0" })] })] }), _jsx("div", { className: "flex-1 overflow-y-auto p-2", children: listLoading ? (_jsx("p", { className: "px-3 py-4 text-sm text-slate-300", children: "\u9898\u76EE\u52A0\u8F7D\u4E2D..." })) : questions.length === 0 ? (_jsx("p", { className: "px-3 py-4 text-sm text-slate-300", children: "\u6682\u65E0\u5339\u914D\u9898\u76EE" })) : (_jsx("ul", { className: "space-y-2", children: questions.map((item) => (_jsx("li", { children: _jsxs("button", { type: "button", onClick: () => setSelectedQuestionId(item.id), className: `w-full rounded-xl border p-3 text-left transition ${selectedQuestionId === item.id
                                                            ? "border-accent bg-black/20"
                                                            : "border-border bg-transparent hover:bg-white/5"}`, children: [_jsxs("p", { className: "text-xs text-slate-400", children: ["#", item.id] }), _jsx("p", { className: "mt-1 line-clamp-2 text-sm font-medium", children: item.title }), _jsxs("div", { className: "mt-2 flex flex-wrap items-center gap-2 text-xs", children: [_jsx("span", { className: difficultyStyle[item.difficulty], children: difficultyLabel[item.difficulty] }), _jsx("span", { className: "text-slate-400", children: categoryLabel[item.category] }), _jsx("span", { className: `rounded-full px-2 py-0.5 ${statusStyle[item.userStatus]}`, children: statusLabel[item.userStatus] })] })] }) }, item.id))) })) }), _jsxs("div", { className: "flex items-center justify-between border-t border-border p-3 text-sm text-slate-300", children: [_jsx("button", { type: "button", className: "rounded-md border border-border px-3 py-1 transition hover:bg-white/10 disabled:opacity-40", disabled: page <= 1 || listLoading, onClick: () => void fetchQuestionList(page - 1), children: "\u4E0A\u4E00\u9875" }), _jsxs("span", { children: ["\u7B2C ", page, " / ", totalPages, " \u9875"] }), _jsx("button", { type: "button", className: "rounded-md border border-border px-3 py-1 transition hover:bg-white/10 disabled:opacity-40", disabled: page >= totalPages || listLoading, onClick: () => void fetchQuestionList(page + 1), children: "\u4E0B\u4E00\u9875" })] })] }), _jsx("main", { className: "min-h-[420px] rounded-2xl border border-border bg-panel p-5 md:min-h-0 md:overflow-y-auto", children: detailLoading ? (_jsx("p", { className: "text-sm text-slate-300", children: "\u8BE6\u60C5\u52A0\u8F7D\u4E2D..." })) : !selectedQuestion ? (_jsx("p", { className: "text-sm text-slate-300", children: "\u8BF7\u9009\u62E9\u5DE6\u4FA7\u9898\u76EE\u67E5\u770B\u8BE6\u60C5\u3002" })) : (_jsxs("article", { children: [_jsxs("div", { className: "flex flex-wrap items-center gap-2 text-xs", children: [_jsxs("span", { className: "rounded-full bg-slate-700/60 px-2 py-1 text-slate-200", children: ["ID ", selectedQuestion.id] }), _jsx("span", { className: `rounded-full px-2 py-1 ${statusStyle[selectedQuestion.userStatus]}`, children: statusLabel[selectedQuestion.userStatus] }), _jsx("span", { className: difficultyStyle[selectedQuestion.difficulty], children: difficultyLabel[selectedQuestion.difficulty] }), _jsx("span", { className: "text-slate-400", children: categoryLabel[selectedQuestion.category] })] }), _jsx("h2", { className: "mt-3 text-2xl font-semibold leading-tight", children: selectedQuestion.title }), _jsx("div", { className: "prose prose-invert mt-5 max-w-none prose-p:text-slate-200 prose-strong:text-white prose-li:text-slate-200", children: _jsx(ReactMarkdown, { children: selectedQuestion.content }) }), _jsxs("section", { className: "mt-6 rounded-xl border border-border bg-black/15 p-4", children: [_jsx("h3", { className: "text-sm font-medium text-slate-100", children: "\u7B54\u9898\u533A\u57DF" }), _jsxs("p", { className: "mt-2 text-xs text-slate-400", children: ["\u9898\u578B\uFF1A", selectedQuestion.answerType === "text"
                                                                ? "简答题"
                                                                : selectedQuestion.answerType === "single_choice"
                                                                    ? "单选题"
                                                                    : "多选题"] }), selectedQuestion.answerType === "text" ? (_jsx("textarea", { className: "mt-3 h-36 w-full rounded-lg border border-border bg-black/20 p-3 text-sm text-white outline-none transition focus:border-accent", placeholder: "\u8BF7\u8F93\u5165\u4F60\u7684\u7B54\u6848", value: textAnswer, onChange: (event) => setTextAnswer(event.target.value) })) : (_jsx("div", { className: "mt-3 space-y-2", children: (selectedQuestion.options ?? []).map((option, index) => (_jsxs("label", { className: "flex items-start gap-2 rounded-lg border border-border bg-black/10 px-3 py-2 text-sm text-slate-200", children: [_jsx("input", { type: selectedQuestion.answerType === "single_choice" ? "radio" : "checkbox", name: `answer-${selectedQuestion.id}`, checked: selectedQuestion.answerType === "single_choice"
                                                                        ? singleChoiceAnswer === index
                                                                        : multiChoiceAnswer.includes(index), onChange: () => {
                                                                        if (selectedQuestion.answerType === "single_choice") {
                                                                            setSingleChoiceAnswer(index);
                                                                        }
                                                                        else {
                                                                            toggleMultiChoice(index);
                                                                        }
                                                                    } }), _jsx("span", { children: option })] }, `${selectedQuestion.id}-${index}`))) })), _jsx("button", { type: "button", className: "mt-4 rounded-lg bg-accent px-5 py-2 text-sm font-medium text-slate-900 transition hover:brightness-110 disabled:opacity-50", onClick: () => void submitAnswer(), disabled: submitLoading, children: submitLoading ? "提交中..." : "提交答案" })] })] })) })] })) : (_jsx("section", { className: "rounded-2xl border border-border bg-panel p-5", children: profileLoading ? (_jsx("p", { className: "text-sm text-slate-300", children: "\u4E2A\u4EBA\u6570\u636E\u52A0\u8F7D\u4E2D..." })) : !profile ? (_jsx("p", { className: "text-sm text-slate-300", children: "\u6682\u65E0\u4E2A\u4EBA\u6570\u636E" })) : (_jsxs("div", { className: "space-y-5", children: [_jsxs("div", { className: "grid gap-3 md:grid-cols-4", children: [_jsxs("div", { className: "rounded-xl border border-border bg-black/15 p-4", children: [_jsx("p", { className: "text-xs text-slate-400", children: "\u7528\u6237\u540D" }), _jsx("p", { className: "mt-2 text-lg font-semibold", children: profile.username })] }), _jsxs("div", { className: "rounded-xl border border-border bg-black/15 p-4", children: [_jsx("p", { className: "text-xs text-slate-400", children: "\u603B\u63D0\u4EA4\u6B21\u6570" }), _jsx("p", { className: "mt-2 text-lg font-semibold", children: profile.totalSubmissions })] }), _jsxs("div", { className: "rounded-xl border border-border bg-black/15 p-4", children: [_jsx("p", { className: "text-xs text-slate-400", children: "\u901A\u8FC7\u9898\u76EE\u6570" }), _jsx("p", { className: "mt-2 text-lg font-semibold", children: profile.passedQuestions })] }), _jsxs("div", { className: "rounded-xl border border-border bg-black/15 p-4", children: [_jsx("p", { className: "text-xs text-slate-400", children: "\u901A\u8FC7\u7387" }), _jsxs("p", { className: "mt-2 text-lg font-semibold", children: [profile.passRate, "%"] })] })] }), _jsxs("div", { className: "rounded-xl border border-border bg-black/10 p-4", children: [_jsx("p", { className: "text-sm font-medium text-slate-100", children: "\u6700\u8FD1 5 \u6B21\u63D0\u4EA4" }), profile.recentSubmissions.length === 0 ? (_jsx("p", { className: "mt-3 text-sm text-slate-400", children: "\u6682\u65E0\u63D0\u4EA4\u8BB0\u5F55" })) : (_jsx("ul", { className: "mt-3 space-y-2", children: profile.recentSubmissions.map((item) => (_jsxs("li", { className: "flex flex-col gap-1 rounded-lg border border-border bg-black/15 px-3 py-2 md:flex-row md:items-center md:justify-between", children: [_jsxs("span", { className: "text-sm text-slate-200", children: ["#", item.questionId, " ", item.questionTitle] }), _jsxs("div", { className: "flex items-center gap-2 text-xs", children: [_jsx("span", { className: item.isCorrect ? "text-emerald-300" : "text-amber-300", children: item.isCorrect ? "正确" : "错误" }), _jsx("span", { className: "text-slate-400", children: new Date(item.submittedAt).toLocaleString() })] })] }, item.id))) }))] })] })) }))] }), toast ? (_jsx("div", { className: "fixed right-4 top-4 z-50", children: _jsx("div", { className: `rounded-lg border px-4 py-3 text-sm shadow-xl ${toast.type === "success"
                            ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-100"
                            : "border-rose-400/40 bg-rose-500/20 text-rose-100"}`, children: toast.text }) })) : null] }));
    }
    return (_jsxs("div", { className: "min-h-screen bg-[radial-gradient(circle_at_top_left,_#202838_0%,_#0f1115_45%,_#08090b_100%)] text-slate-100", children: [_jsxs("div", { className: "mx-auto grid min-h-screen max-w-6xl items-center gap-6 p-6 md:grid-cols-2 md:p-10", children: [_jsxs("section", { className: "rounded-3xl border border-border bg-panel/80 p-6 backdrop-blur md:p-8", children: [_jsx("p", { className: "text-xs uppercase tracking-[0.35em] text-accent", children: "Circuit Practice" }), _jsx("h1", { className: "mt-4 text-3xl font-semibold leading-tight", children: "\u5D4C\u5165\u5F0F\u4E0E\u7535\u8DEF\u77E5\u8BC6\u5237\u9898\u5E73\u53F0" }), _jsx("p", { className: "mt-4 text-slate-300", children: "\u5DF2\u652F\u6301\u6CE8\u518C\u767B\u5F55\u3001\u9A8C\u8BC1\u7801\u3001\u505A\u9898\u3001\u5224\u9898\u3001\u4E2A\u4EBA\u4E2D\u5FC3\u4E0E\u63D0\u4EA4\u5386\u53F2\u7EDF\u8BA1\u3002" }), _jsxs("div", { className: "mt-6 rounded-xl border border-border bg-black/15 p-4 text-sm text-slate-300", children: ["\u7528\u6237\u540D\u89C4\u5219\uFF1A3~20 \u4F4D\uFF0C\u5B57\u6BCD/\u6570\u5B57/\u4E0B\u5212\u7EBF\u3002", _jsx("br", {}), "\u5BC6\u7801\u89C4\u5219\uFF1A\u81F3\u5C11 8 \u4F4D\uFF0C\u5FC5\u987B\u5305\u542B\u5B57\u6BCD\u4E0E\u6570\u5B57\u3002"] })] }), _jsxs("section", { className: "rounded-3xl border border-border bg-panel p-6 shadow-2xl md:p-8", children: [_jsxs("div", { className: "mb-6 flex rounded-xl border border-border p-1", children: [_jsx("button", { type: "button", className: `flex-1 rounded-lg py-2 text-sm font-medium transition ${mode === "login" ? "bg-accent text-slate-900" : "text-slate-300 hover:text-white"}`, onClick: () => onModeChange("login"), children: "\u767B\u5F55" }), _jsx("button", { type: "button", className: `flex-1 rounded-lg py-2 text-sm font-medium transition ${mode === "register" ? "bg-accent text-slate-900" : "text-slate-300 hover:text-white"}`, onClick: () => onModeChange("register"), children: "\u6CE8\u518C" })] }), _jsxs("form", { className: "space-y-4", onSubmit: (event) => void onSubmitAuth(event), children: [_jsxs("label", { className: "block", children: [_jsx("span", { className: "mb-2 block text-sm text-slate-300", children: "\u7528\u6237\u540D" }), _jsx("input", { className: "w-full rounded-lg border border-border bg-black/20 px-3 py-2 text-sm text-white outline-none transition focus:border-accent", value: username, onChange: (event) => setUsername(event.target.value.trim()), placeholder: "\u4F8B\u5982: embedded_learner" })] }), _jsxs("label", { className: "block", children: [_jsx("span", { className: "mb-2 block text-sm text-slate-300", children: "\u5BC6\u7801" }), _jsx("input", { type: "password", className: "w-full rounded-lg border border-border bg-black/20 px-3 py-2 text-sm text-white outline-none transition focus:border-accent", value: password, onChange: (event) => setPassword(event.target.value), placeholder: "\u8BF7\u8F93\u5165\u5BC6\u7801" })] }), showPasswordRule ? (_jsxs("div", { className: "rounded-lg border border-border bg-black/10 p-3 text-xs text-slate-300", children: [_jsx("p", { className: passwordTips.validLength ? "text-success" : "text-slate-300", children: "\u81F3\u5C11 8 \u4F4D" }), _jsx("p", { className: passwordTips.validCharMix ? "text-success" : "text-slate-300", children: "\u5305\u542B\u5B57\u6BCD\u4E0E\u6570\u5B57" })] })) : null, mode === "register" ? (_jsxs("div", { className: "rounded-lg border border-border bg-black/10 p-3", children: [_jsxs("p", { className: "text-sm text-slate-300", children: ["\u9A8C\u8BC1\u7801\uFF1A", captchaQuestion || "加载中..."] }), _jsxs("div", { className: "mt-3 flex gap-2", children: [_jsx("input", { className: "flex-1 rounded-lg border border-border bg-black/20 px-3 py-2 text-sm text-white outline-none transition focus:border-accent", value: captchaAnswer, onChange: (event) => setCaptchaAnswer(event.target.value.trim()), placeholder: "\u8F93\u5165\u7ED3\u679C" }), _jsx("button", { type: "button", className: "rounded-lg border border-border px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10", onClick: () => void fetchCaptcha(), children: "\u5237\u65B0" })] })] })) : null, _jsx("button", { type: "submit", disabled: !canSubmitAuthForm || isSubmitting, className: "w-full rounded-lg bg-accent px-4 py-2 font-medium text-slate-900 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40", children: isSubmitting ? "提交中..." : mode === "register" ? "注册并登录" : "登录" })] }), message ? (_jsx("p", { className: `mt-4 text-sm ${isError ? "text-danger" : "text-success"}`, children: message })) : null] })] }), toast ? (_jsx("div", { className: "fixed right-4 top-4 z-50", children: _jsx("div", { className: `rounded-lg border px-4 py-3 text-sm shadow-xl ${toast.type === "success"
                        ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-100"
                        : "border-rose-400/40 bg-rose-500/20 text-rose-100"}`, children: toast.text }) })) : null] }));
}
export default App;
