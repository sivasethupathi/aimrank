-- CreateEnum
CREATE TYPE "AccountStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'DELETED');

-- CreateEnum
CREATE TYPE "AdminRole" AS ENUM ('SUPER_ADMIN', 'CONTENT_MANAGER', 'REVIEWER', 'EXAM_MANAGER', 'SUPPORT');

-- CreateEnum
CREATE TYPE "OtpChannel" AS ENUM ('EMAIL', 'SMS');

-- CreateEnum
CREATE TYPE "LifecycleStatus" AS ENUM ('DRAFT', 'ACTIVE', 'RETIRED');

-- CreateEnum
CREATE TYPE "QuestionType" AS ENUM ('SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE', 'ASSERTION_REASON', 'NUMERICAL', 'FILL_BLANK');

-- CreateEnum
CREATE TYPE "Difficulty" AS ENUM ('EASY', 'MODERATE', 'DIFFICULT', 'VERY_DIFFICULT');

-- CreateEnum
CREATE TYPE "VersionStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED', 'REJECTED', 'SUPERSEDED');

-- CreateEnum
CREATE TYPE "QuestionOrigin" AS ENUM ('MANUAL', 'IMPORT', 'AI');

-- CreateEnum
CREATE TYPE "SourceType" AS ENUM ('ORIGINAL', 'PREVIOUS_YEAR', 'LICENSED', 'AI_GENERATED');

-- CreateEnum
CREATE TYPE "ReviewDecision" AS ENUM ('APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "BatchStatus" AS ENUM ('VALIDATED', 'IMPORTED', 'DISCARDED');

-- CreateEnum
CREATE TYPE "RowAction" AS ENUM ('CREATE', 'UPDATE', 'ERROR');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "emailVerifiedAt" TIMESTAMP(3),
    "mobile" TEXT,
    "mobileVerifiedAt" TIMESTAMP(3),
    "status" "AccountStatus" NOT NULL DEFAULT 'ACTIVE',
    "onboardedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "userId" TEXT NOT NULL,
    "role" "AdminRole" NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "grantedBy" TEXT,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("userId","role")
);

-- CreateTable
CREATE TABLE "candidate_profile" (
    "userId" TEXT NOT NULL,
    "preferredLanguage" TEXT NOT NULL DEFAULT 'en',
    "state" TEXT,
    "education" TEXT,
    "employmentStatus" TEXT,
    "coachingInstitute" TEXT,
    "dateOfBirth" DATE,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "candidate_profile_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "candidate_exam_registration" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "stageId" TEXT,
    "targetDate" DATE,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "candidate_exam_registration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "candidate_consent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "consentType" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "withdrawnAt" TIMESTAMP(3),

    CONSTRAINT "candidate_consent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "otp_requests" (
    "id" TEXT NOT NULL,
    "channel" "OtpChannel" NOT NULL,
    "destination" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otp_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "summary" TEXT,
    "before" JSONB,
    "after" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_category" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_master" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_master_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_version" (
    "id" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "effectiveFrom" DATE,
    "effectiveTo" DATE,
    "status" "LifecycleStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_version_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_stage" (
    "id" TEXT NOT NULL,
    "examVersionId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "exam_stage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "syllabus_version" (
    "id" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "effectiveFrom" DATE,
    "status" "LifecycleStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "syllabus_version_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "syllabus_mapping" (
    "syllabusVersionId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "syllabus_mapping_pkey" PRIMARY KEY ("syllabusVersionId","topicId")
);

-- CreateTable
CREATE TABLE "subject_master" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subject_master_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "topic_master" (
    "id" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "topic_master_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subtopic_master" (
    "id" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "subtopic_master_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "concept_master" (
    "id" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "subtopicId" TEXT,
    "name" TEXT NOT NULL,

    CONSTRAINT "concept_master_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_blueprint" (
    "id" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "syllabusVersionId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "name" TEXT NOT NULL,
    "totalQuestions" INTEGER NOT NULL,
    "maximumMarks" DECIMAL(8,2) NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "sectionalTiming" BOOLEAN NOT NULL DEFAULT false,
    "negativeMarks" DECIMAL(6,3) NOT NULL DEFAULT 0,
    "sections" JSONB,
    "difficultyDistribution" JSONB,
    "status" "LifecycleStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_blueprint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "question_master" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" "QuestionType" NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en',
    "origin" "QuestionOrigin" NOT NULL DEFAULT 'MANUAL',
    "publishedVersionId" TEXT,
    "releaseAt" TIMESTAMP(3),
    "retiredAt" TIMESTAMP(3),
    "batchId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "question_master_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "question_version" (
    "id" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "status" "VersionStatus" NOT NULL DEFAULT 'DRAFT',
    "stem" TEXT NOT NULL,
    "difficulty" "Difficulty" NOT NULL DEFAULT 'MODERATE',
    "marks" DECIMAL(6,3) NOT NULL DEFAULT 1,
    "negativeMarks" DECIMAL(6,3) NOT NULL DEFAULT 0,
    "explanation" TEXT,
    "imageUrl" TEXT,
    "contentHash" TEXT NOT NULL,
    "changeNote" TEXT,
    "authorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "question_version_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "question_options" (
    "id" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,

    CONSTRAINT "question_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "question_answer_key" (
    "id" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "keyVersion" INTEGER NOT NULL DEFAULT 1,
    "correct" JSONB NOT NULL,
    "isCurrent" BOOLEAN NOT NULL DEFAULT true,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "question_answer_key_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "question_topic_mapping" (
    "questionId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "subtopicId" TEXT,
    "conceptId" TEXT,
    "weight" DECIMAL(4,2) NOT NULL DEFAULT 1,

    CONSTRAINT "question_topic_mapping_pkey" PRIMARY KEY ("questionId","topicId")
);

-- CreateTable
CREATE TABLE "question_exam_mapping" (
    "questionId" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "stageId" TEXT,

    CONSTRAINT "question_exam_mapping_pkey" PRIMARY KEY ("questionId","examId")
);

-- CreateTable
CREATE TABLE "question_source" (
    "questionId" TEXT NOT NULL,
    "sourceType" "SourceType" NOT NULL DEFAULT 'ORIGINAL',
    "examName" TEXT,
    "year" INTEGER,
    "reference" TEXT,
    "rightsStatus" TEXT,

    CONSTRAINT "question_source_pkey" PRIMARY KEY ("questionId")
);

-- CreateTable
CREATE TABLE "question_review" (
    "id" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "decision" "ReviewDecision" NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "question_review_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_batch" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "status" "BatchStatus" NOT NULL DEFAULT 'VALIDATED',
    "createMissingTopics" BOOLEAN NOT NULL DEFAULT false,
    "totalRows" INTEGER NOT NULL,
    "validRows" INTEGER NOT NULL,
    "errorRows" INTEGER NOT NULL,
    "releaseAt" TIMESTAMP(3),
    "uploadedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "importedAt" TIMESTAMP(3),

    CONSTRAINT "import_batch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_batch_row" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "rowNumber" INTEGER NOT NULL,
    "action" "RowAction" NOT NULL,
    "data" JSONB NOT NULL,
    "errors" JSONB,
    "warnings" JSONB,
    "questionId" TEXT,

    CONSTRAINT "import_batch_row_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_mobile_key" ON "users"("mobile");

-- CreateIndex
CREATE UNIQUE INDEX "candidate_exam_registration_userId_examId_key" ON "candidate_exam_registration"("userId", "examId");

-- CreateIndex
CREATE INDEX "candidate_consent_userId_consentType_idx" ON "candidate_consent"("userId", "consentType");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_tokenHash_key" ON "sessions"("tokenHash");

-- CreateIndex
CREATE INDEX "sessions_userId_idx" ON "sessions"("userId");

-- CreateIndex
CREATE INDEX "otp_requests_destination_createdAt_idx" ON "otp_requests"("destination", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_entityType_entityId_idx" ON "audit_logs"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "audit_logs_createdAt_idx" ON "audit_logs"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "exam_category_name_key" ON "exam_category"("name");

-- CreateIndex
CREATE UNIQUE INDEX "exam_master_code_key" ON "exam_master"("code");

-- CreateIndex
CREATE UNIQUE INDEX "exam_version_examId_label_key" ON "exam_version"("examId", "label");

-- CreateIndex
CREATE UNIQUE INDEX "exam_stage_examVersionId_code_key" ON "exam_stage"("examVersionId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "syllabus_version_stageId_label_key" ON "syllabus_version"("stageId", "label");

-- CreateIndex
CREATE UNIQUE INDEX "subject_master_name_key" ON "subject_master"("name");

-- CreateIndex
CREATE UNIQUE INDEX "topic_master_subjectId_name_key" ON "topic_master"("subjectId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "subtopic_master_topicId_name_key" ON "subtopic_master"("topicId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "concept_master_topicId_name_key" ON "concept_master"("topicId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "exam_blueprint_stageId_version_key" ON "exam_blueprint"("stageId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "question_master_code_key" ON "question_master"("code");

-- CreateIndex
CREATE UNIQUE INDEX "question_master_publishedVersionId_key" ON "question_master"("publishedVersionId");

-- CreateIndex
CREATE INDEX "question_master_releaseAt_idx" ON "question_master"("releaseAt");

-- CreateIndex
CREATE INDEX "question_version_contentHash_idx" ON "question_version"("contentHash");

-- CreateIndex
CREATE INDEX "question_version_status_idx" ON "question_version"("status");

-- CreateIndex
CREATE UNIQUE INDEX "question_version_questionId_versionNumber_key" ON "question_version"("questionId", "versionNumber");

-- CreateIndex
CREATE UNIQUE INDEX "question_options_versionId_label_key" ON "question_options"("versionId", "label");

-- CreateIndex
CREATE UNIQUE INDEX "question_answer_key_versionId_keyVersion_key" ON "question_answer_key"("versionId", "keyVersion");

-- CreateIndex
CREATE INDEX "question_topic_mapping_topicId_idx" ON "question_topic_mapping"("topicId");

-- CreateIndex
CREATE INDEX "question_exam_mapping_examId_idx" ON "question_exam_mapping"("examId");

-- CreateIndex
CREATE INDEX "import_batch_createdAt_idx" ON "import_batch"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "import_batch_row_batchId_rowNumber_key" ON "import_batch_row"("batchId", "rowNumber");

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "candidate_profile" ADD CONSTRAINT "candidate_profile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "candidate_exam_registration" ADD CONSTRAINT "candidate_exam_registration_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "candidate_exam_registration" ADD CONSTRAINT "candidate_exam_registration_examId_fkey" FOREIGN KEY ("examId") REFERENCES "exam_master"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "candidate_exam_registration" ADD CONSTRAINT "candidate_exam_registration_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "exam_stage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "candidate_consent" ADD CONSTRAINT "candidate_consent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_master" ADD CONSTRAINT "exam_master_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "exam_category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_version" ADD CONSTRAINT "exam_version_examId_fkey" FOREIGN KEY ("examId") REFERENCES "exam_master"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_stage" ADD CONSTRAINT "exam_stage_examVersionId_fkey" FOREIGN KEY ("examVersionId") REFERENCES "exam_version"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "syllabus_version" ADD CONSTRAINT "syllabus_version_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "exam_stage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "syllabus_mapping" ADD CONSTRAINT "syllabus_mapping_syllabusVersionId_fkey" FOREIGN KEY ("syllabusVersionId") REFERENCES "syllabus_version"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "syllabus_mapping" ADD CONSTRAINT "syllabus_mapping_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "topic_master"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topic_master" ADD CONSTRAINT "topic_master_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subject_master"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subtopic_master" ADD CONSTRAINT "subtopic_master_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "topic_master"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concept_master" ADD CONSTRAINT "concept_master_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "topic_master"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concept_master" ADD CONSTRAINT "concept_master_subtopicId_fkey" FOREIGN KEY ("subtopicId") REFERENCES "subtopic_master"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_blueprint" ADD CONSTRAINT "exam_blueprint_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "exam_stage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_blueprint" ADD CONSTRAINT "exam_blueprint_syllabusVersionId_fkey" FOREIGN KEY ("syllabusVersionId") REFERENCES "syllabus_version"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_master" ADD CONSTRAINT "question_master_publishedVersionId_fkey" FOREIGN KEY ("publishedVersionId") REFERENCES "question_version"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_master" ADD CONSTRAINT "question_master_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "import_batch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_version" ADD CONSTRAINT "question_version_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "question_master"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_version" ADD CONSTRAINT "question_version_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_options" ADD CONSTRAINT "question_options_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "question_version"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_answer_key" ADD CONSTRAINT "question_answer_key_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "question_version"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_topic_mapping" ADD CONSTRAINT "question_topic_mapping_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "question_master"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_topic_mapping" ADD CONSTRAINT "question_topic_mapping_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "topic_master"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_topic_mapping" ADD CONSTRAINT "question_topic_mapping_subtopicId_fkey" FOREIGN KEY ("subtopicId") REFERENCES "subtopic_master"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_topic_mapping" ADD CONSTRAINT "question_topic_mapping_conceptId_fkey" FOREIGN KEY ("conceptId") REFERENCES "concept_master"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_exam_mapping" ADD CONSTRAINT "question_exam_mapping_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "question_master"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_exam_mapping" ADD CONSTRAINT "question_exam_mapping_examId_fkey" FOREIGN KEY ("examId") REFERENCES "exam_master"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_exam_mapping" ADD CONSTRAINT "question_exam_mapping_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "exam_stage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_source" ADD CONSTRAINT "question_source_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "question_master"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_review" ADD CONSTRAINT "question_review_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "question_master"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_review" ADD CONSTRAINT "question_review_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "question_version"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_review" ADD CONSTRAINT "question_review_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_batch" ADD CONSTRAINT "import_batch_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_batch_row" ADD CONSTRAINT "import_batch_row_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "import_batch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_batch_row" ADD CONSTRAINT "import_batch_row_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "question_master"("id") ON DELETE SET NULL ON UPDATE CASCADE;
