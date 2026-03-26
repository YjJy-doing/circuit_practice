-- Create users table
CREATE TABLE "users" (
  "id" SERIAL PRIMARY KEY,
  "username" VARCHAR(50) NOT NULL UNIQUE,
  "password" VARCHAR(255) NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create questions table
CREATE TABLE "questions" (
  "id" SERIAL PRIMARY KEY,
  "title" VARCHAR(200) NOT NULL,
  "content" TEXT NOT NULL,
  "difficulty" VARCHAR(10) NOT NULL,
  "category" VARCHAR(20) NOT NULL,
  "answer" TEXT NOT NULL,
  "answer_type" VARCHAR(20) NOT NULL,
  "options" JSONB,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create submissions table
CREATE TABLE "submissions" (
  "id" SERIAL PRIMARY KEY,
  "user_id" INTEGER NOT NULL,
  "question_id" INTEGER NOT NULL,
  "answer" TEXT NOT NULL,
  "is_correct" BOOLEAN NOT NULL,
  "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "submissions_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "submissions_question_id_fkey"
    FOREIGN KEY ("question_id") REFERENCES "questions"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "submissions_user_id_idx" ON "submissions" ("user_id");
CREATE INDEX "submissions_question_id_idx" ON "submissions" ("question_id");
