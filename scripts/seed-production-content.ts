import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PrismaPg } from "@prisma/adapter-pg";

import { buildProductionSeed } from "../src/lib/production-content-import";
import type { YorushikaStore } from "../src/lib/yorushika-store";

type PrismaClientLike = {
  artist: {
    upsert(args: unknown): Promise<{ id: string }>;
  };
  album: {
    upsert(args: unknown): Promise<{ id: string }>;
  };
  song: {
    upsert(args: unknown): Promise<{ id: string }>;
  };
  songAlias: {
    createMany(args: unknown): Promise<unknown>;
  };
  lyricSource: {
    upsert(args: unknown): Promise<unknown>;
  };
  lyricLine: {
    deleteMany(args: unknown): Promise<unknown>;
    createMany(args: unknown): Promise<unknown>;
  };
  $transaction<T>(fn: (tx: PrismaClientLike) => Promise<T>): Promise<T>;
  $disconnect(): Promise<void>;
};

async function loadPrismaClient(): Promise<new (args: { adapter: PrismaPg }) => PrismaClientLike> {
  const generatedClientPath = "../src/generated/prisma/client";
  const mod = (await import(generatedClientPath)) as {
    PrismaClient: new (args: { adapter: PrismaPg }) => PrismaClientLike;
  };
  return mod.PrismaClient;
}

function getSeedDatabaseUrl(): string {
  const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;

  if (!url) {
    throw new Error("Set DATABASE_URL before running the production content seed.");
  }

  return url;
}

async function main() {
  const path = join(process.cwd(), "src", "data", "yorushika-lyrics.json");
  const store = JSON.parse(readFileSync(path, "utf8")) as YorushikaStore;
  const seed = buildProductionSeed(store);
  const PrismaClient = await loadPrismaClient();
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: getSeedDatabaseUrl() }),
  });

  try {
    await prisma.$transaction(async (tx) => {
      const artist = await tx.artist.upsert({
        where: { name: seed.artist.name },
        create: {
          name: seed.artist.name,
          nameRomaji: seed.artist.aliases.find((alias) => /[a-z]/i.test(alias)) ?? null,
        },
        update: {
          nameRomaji: seed.artist.aliases.find((alias) => /[a-z]/i.test(alias)) ?? null,
        },
      });

      for (const song of seed.songs) {
        const album = await tx.album.upsert({
          where: {
            artistId_title: {
              artistId: artist.id,
              title: song.album,
            },
          },
          create: {
            artistId: artist.id,
            title: song.album,
          },
          update: {},
        });

        const savedSong = await tx.song.upsert({
          where: {
            artistId_title_albumId: {
              artistId: artist.id,
              title: song.title,
              albumId: album.id,
            },
          },
          create: {
            artistId: artist.id,
            albumId: album.id,
            spotifyId: song.spotifyId,
            title: song.title,
            titleRomaji: song.titleRomaji,
            titleEnglish: song.titleEnglish,
            contentStatus: song.contentStatus,
          },
          update: {
            spotifyId: song.spotifyId,
            titleRomaji: song.titleRomaji,
            titleEnglish: song.titleEnglish,
            contentStatus: song.contentStatus,
          },
        });

        if (song.titleAliases.length > 0) {
          await tx.songAlias.createMany({
            data: song.titleAliases.map((value) => ({
              songId: savedSong.id,
              value,
            })),
            skipDuplicates: true,
          });
        }

        await tx.lyricSource.upsert({
          where: {
            songId_provider: {
              songId: savedSong.id,
              provider: song.lyricSource.provider,
            },
          },
          create: {
            songId: savedSong.id,
            ...song.lyricSource,
          },
          update: {
            providerId: song.lyricSource.providerId,
            licenseNote: song.lyricSource.licenseNote,
          },
        });

        await tx.lyricLine.deleteMany({ where: { songId: savedSong.id } });
        await tx.lyricLine.createMany({
          data: song.lines.map((line) => ({
            songId: savedSong.id,
            lineIndex: line.lineIndex,
            japanese: line.japanese,
            romaji: line.romaji,
            startMs: line.startMs,
            endMs: line.endMs,
          })),
        });
      }
    });

    console.log(`Seeded ${seed.songs.length} songs for ${seed.artist.name}.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
