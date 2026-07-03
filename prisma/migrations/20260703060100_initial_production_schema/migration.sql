-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "ContentStatus" AS ENUM ('draft', 'needs_review', 'published', 'archived');

-- CreateEnum
CREATE TYPE "TranslationLanguage" AS ENUM ('en', 'id');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "spotifyUserId" TEXT NOT NULL,
    "displayName" TEXT,
    "imageUrl" TEXT,
    "preferredLanguage" "TranslationLanguage" NOT NULL DEFAULT 'en',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "spotify_accounts" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "accessTokenEncrypted" TEXT NOT NULL,
    "refreshTokenEncrypted" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "spotify_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "artists" (
    "id" UUID NOT NULL,
    "spotifyId" TEXT,
    "name" TEXT NOT NULL,
    "nameRomaji" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "artists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "albums" (
    "id" UUID NOT NULL,
    "artistId" UUID NOT NULL,
    "spotifyId" TEXT,
    "title" TEXT NOT NULL,
    "titleRomaji" TEXT,
    "coverUrl" TEXT,
    "releaseDate" DATE,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "albums_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "songs" (
    "id" UUID NOT NULL,
    "artistId" UUID NOT NULL,
    "albumId" UUID,
    "spotifyId" TEXT,
    "title" TEXT NOT NULL,
    "titleRomaji" TEXT,
    "titleEnglish" TEXT,
    "durationMs" INTEGER,
    "coverUrl" TEXT,
    "contentStatus" "ContentStatus" NOT NULL DEFAULT 'draft',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "songs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "song_aliases" (
    "id" UUID NOT NULL,
    "songId" UUID NOT NULL,
    "value" TEXT NOT NULL,

    CONSTRAINT "song_aliases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lyric_sources" (
    "id" UUID NOT NULL,
    "songId" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "providerId" TEXT,
    "licenseNote" TEXT,
    "sourceUrl" TEXT,
    "importedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lyric_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lyric_lines" (
    "id" UUID NOT NULL,
    "songId" UUID NOT NULL,
    "lineIndex" INTEGER NOT NULL,
    "startMs" INTEGER,
    "endMs" INTEGER,
    "japanese" TEXT NOT NULL,
    "romaji" TEXT,
    "furigana" TEXT,

    CONSTRAINT "lyric_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "line_translations" (
    "id" UUID NOT NULL,
    "lyricLineId" UUID NOT NULL,
    "language" "TranslationLanguage" NOT NULL,
    "text" TEXT NOT NULL,
    "status" "ContentStatus" NOT NULL DEFAULT 'draft',
    "reviewedAt" TIMESTAMPTZ(6),

    CONSTRAINT "line_translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "line_annotations" (
    "id" UUID NOT NULL,
    "lyricLineId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" "ContentStatus" NOT NULL DEFAULT 'draft',

    CONSTRAINT "line_annotations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "song_references" (
    "id" UUID NOT NULL,
    "songId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "author" TEXT,
    "referenceType" TEXT,
    "description" TEXT NOT NULL,
    "sourceUrl" TEXT,
    "status" "ContentStatus" NOT NULL DEFAULT 'draft',

    CONSTRAINT "song_references_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_favorites" (
    "userId" UUID NOT NULL,
    "songId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_favorites_pkey" PRIMARY KEY ("userId","songId")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_spotifyUserId_key" ON "users"("spotifyUserId");

-- CreateIndex
CREATE UNIQUE INDEX "spotify_accounts_userId_key" ON "spotify_accounts"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "artists_spotifyId_key" ON "artists"("spotifyId");

-- CreateIndex
CREATE UNIQUE INDEX "artists_name_key" ON "artists"("name");

-- CreateIndex
CREATE INDEX "artists_name_idx" ON "artists"("name");

-- CreateIndex
CREATE UNIQUE INDEX "albums_spotifyId_key" ON "albums"("spotifyId");

-- CreateIndex
CREATE INDEX "albums_title_idx" ON "albums"("title");

-- CreateIndex
CREATE UNIQUE INDEX "albums_artistId_title_key" ON "albums"("artistId", "title");

-- CreateIndex
CREATE UNIQUE INDEX "songs_spotifyId_key" ON "songs"("spotifyId");

-- CreateIndex
CREATE INDEX "songs_title_idx" ON "songs"("title");

-- CreateIndex
CREATE INDEX "songs_titleRomaji_idx" ON "songs"("titleRomaji");

-- CreateIndex
CREATE INDEX "songs_titleEnglish_idx" ON "songs"("titleEnglish");

-- CreateIndex
CREATE INDEX "songs_contentStatus_idx" ON "songs"("contentStatus");

-- CreateIndex
CREATE UNIQUE INDEX "songs_artistId_title_albumId_key" ON "songs"("artistId", "title", "albumId");

-- CreateIndex
CREATE INDEX "song_aliases_value_idx" ON "song_aliases"("value");

-- CreateIndex
CREATE UNIQUE INDEX "song_aliases_songId_value_key" ON "song_aliases"("songId", "value");

-- CreateIndex
CREATE UNIQUE INDEX "lyric_sources_songId_provider_key" ON "lyric_sources"("songId", "provider");

-- CreateIndex
CREATE INDEX "lyric_lines_songId_startMs_idx" ON "lyric_lines"("songId", "startMs");

-- CreateIndex
CREATE UNIQUE INDEX "lyric_lines_songId_lineIndex_key" ON "lyric_lines"("songId", "lineIndex");

-- CreateIndex
CREATE INDEX "line_translations_status_idx" ON "line_translations"("status");

-- CreateIndex
CREATE UNIQUE INDEX "line_translations_lyricLineId_language_key" ON "line_translations"("lyricLineId", "language");

-- CreateIndex
CREATE INDEX "line_annotations_status_idx" ON "line_annotations"("status");

-- CreateIndex
CREATE INDEX "song_references_status_idx" ON "song_references"("status");

-- AddForeignKey
ALTER TABLE "spotify_accounts" ADD CONSTRAINT "spotify_accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "albums" ADD CONSTRAINT "albums_artistId_fkey" FOREIGN KEY ("artistId") REFERENCES "artists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "songs" ADD CONSTRAINT "songs_artistId_fkey" FOREIGN KEY ("artistId") REFERENCES "artists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "songs" ADD CONSTRAINT "songs_albumId_fkey" FOREIGN KEY ("albumId") REFERENCES "albums"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "song_aliases" ADD CONSTRAINT "song_aliases_songId_fkey" FOREIGN KEY ("songId") REFERENCES "songs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lyric_sources" ADD CONSTRAINT "lyric_sources_songId_fkey" FOREIGN KEY ("songId") REFERENCES "songs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lyric_lines" ADD CONSTRAINT "lyric_lines_songId_fkey" FOREIGN KEY ("songId") REFERENCES "songs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "line_translations" ADD CONSTRAINT "line_translations_lyricLineId_fkey" FOREIGN KEY ("lyricLineId") REFERENCES "lyric_lines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "line_annotations" ADD CONSTRAINT "line_annotations_lyricLineId_fkey" FOREIGN KEY ("lyricLineId") REFERENCES "lyric_lines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "song_references" ADD CONSTRAINT "song_references_songId_fkey" FOREIGN KEY ("songId") REFERENCES "songs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_favorites" ADD CONSTRAINT "user_favorites_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_favorites" ADD CONSTRAINT "user_favorites_songId_fkey" FOREIGN KEY ("songId") REFERENCES "songs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
