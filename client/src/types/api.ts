export type ApiResponse<T> = {
  success: boolean;
  data?: T;
  message?: string;
};

export type AuthUser = {
  id: number;
  username: string;
  createdAt?: string;
};

export type AuthPayload = {
  token: string;
  user: AuthUser;
};

export type CaptchaPayload = {
  captchaId: string;
  question: string;
};

export type UserStatus = "unstarted" | "passed" | "attempted";

export type QuestionListItem = {
  id: number;
  title: string;
  difficulty: "easy" | "medium" | "hard";
  category: "embedded" | "circuit" | "mixed";
  userStatus: UserStatus;
};

export type QuestionListPayload = {
  items: QuestionListItem[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

export type QuestionDetailPayload = {
  id: number;
  title: string;
  content: string;
  difficulty: "easy" | "medium" | "hard";
  category: "embedded" | "circuit" | "mixed";
  answerType: "text" | "single_choice" | "multi_choice";
  options: string[] | null;
  userStatus: UserStatus;
};

export type SubmissionPayload = {
  submission: {
    id: number;
    submittedAt: string;
    isCorrect: boolean;
  };
  isCorrect: boolean;
  userStatus: UserStatus;
};

export type ProfilePayload = {
  username: string;
  createdAt: string;
  totalSubmissions: number;
  passedQuestions: number;
  passRate: number;
  recentSubmissions: Array<{
    id: number;
    submittedAt: string;
    isCorrect: boolean;
    questionId: number;
    questionTitle: string;
  }>;
};
