type AnswerType = "text" | "single_choice" | "multi_choice";

type JudgeInput = {
  answerType: AnswerType;
  standardAnswer: string;
  submittedAnswer: unknown;
};

type JudgeResult = {
  isCorrect: boolean;
  storedAnswer: string;
};

function normalizeTextAnswer(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function toChoiceIndex(value: unknown) {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0) {
    return value;
  }

  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    return Number(value.trim());
  }

  return null;
}

function normalizeMultiChoice(value: unknown): number[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const normalized: number[] = [];
  for (const item of value) {
    const index = toChoiceIndex(item);
    if (index === null) {
      return null;
    }
    normalized.push(index);
  }

  const uniqueSorted = [...new Set(normalized)].sort((a, b) => a - b);
  return uniqueSorted;
}

export function judgeAnswer({ answerType, standardAnswer, submittedAnswer }: JudgeInput): JudgeResult {
  if (answerType === "text") {
    if (typeof submittedAnswer !== "string") {
      throw new Error("简答题答案必须为字符串");
    }

    const normalizedSubmitted = normalizeTextAnswer(submittedAnswer);
    const normalizedStandard = normalizeTextAnswer(standardAnswer);

    return {
      isCorrect: normalizedSubmitted === normalizedStandard,
      storedAnswer: submittedAnswer.trim()
    };
  }

  if (answerType === "single_choice") {
    const submittedIndex = toChoiceIndex(submittedAnswer);
    if (submittedIndex === null) {
      throw new Error("单选题答案必须为选项索引");
    }

    const normalizedStandard = toChoiceIndex(standardAnswer);
    if (normalizedStandard === null) {
      throw new Error("题库标准答案格式错误");
    }

    return {
      isCorrect: submittedIndex === normalizedStandard,
      storedAnswer: String(submittedIndex)
    };
  }

  const submittedIndexes = normalizeMultiChoice(submittedAnswer);
  if (!submittedIndexes) {
    throw new Error("多选题答案必须为索引数组");
  }

  let standardIndexes: number[];
  try {
    const parsed = JSON.parse(standardAnswer) as unknown;
    const normalizedStandard = normalizeMultiChoice(parsed);
    if (!normalizedStandard) {
      throw new Error("标准答案结构非法");
    }
    standardIndexes = normalizedStandard;
  } catch {
    throw new Error("题库标准答案格式错误");
  }

  const submittedKey = JSON.stringify(submittedIndexes);
  const standardKey = JSON.stringify(standardIndexes);

  return {
    isCorrect: submittedKey === standardKey,
    storedAnswer: submittedKey
  };
}
