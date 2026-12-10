import type { FeaturedCheat, Game } from "../api/catalog";
import { getGameImage } from "./gameCatalog";

type DemoGameDefinition = {
  slug: string;
  title: string;
  imageSlug?: string;
};

const demoGameDefinitions: DemoGameDefinition[] = [
  { slug: "cs2", title: "CS2" },
  { slug: "rust", title: "Rust" },
  { slug: "gta5", title: "GTA 5 RP" },
  { slug: "fortnite", title: "Fortnite" },
  { slug: "apex", title: "Apex Legends" },
  { slug: "valorant", title: "Valorant" },
  { slug: "dayz", title: "DayZ" },
  { slug: "pubg", title: "PUBG" },
  { slug: "pubg-mobile", title: "PUBG Mobile", imageSlug: "pubg" },
  { slug: "cod-mobile", title: "Call of Duty Mobile", imageSlug: "cod-warzone" },
  { slug: "hwid-spoofer", title: "HWID Spoofer", imageSlug: "cs2" },
];

function getDemoGameImage(game: DemoGameDefinition): string | undefined {
  const imageSlug = game.imageSlug ?? game.slug;
  return getGameImage(imageSlug, game.imageSlug ?? game.title);
}

export type DemoAccount = {
  id: number;
  title: string;
  price: number;
  promo_discount_percent: number;
  promo_expires_at: string;
  stock: number;
  in_stock: boolean;
  type: string;
  game_key: string;
  game_name: string;
  isDemo: true;
};

export type DemoGameItem = {
  id: number;
  sort_order: number;
  name: string;
  alias: string;
  text: string;
  price: number;
  image?: string;
  gallery: { type: "image"; url: string; alt: string }[];
  feature_categories: { category_id: number; title: string; features: string[] }[];
  top: number;
  hit: number;
  undetected: number;
  security_status: number;
  purchase_count: number;
  last_purchase_at: null;
  promo_discount_percent: number;
  promo_expires_at: string;
  isDemo: true;
};

function getGameDefinition(slug: string): DemoGameDefinition {
  return demoGameDefinitions.find((game) => game.slug === slug) ?? {
    slug,
    title: slug.replace(/[-_]/g, " ").toUpperCase() || "Игра",
  };
}

export function getDemoGames(): (Game & { image?: string })[] {
  return demoGameDefinitions.map((game, index) => ({
    id: -(index + 1),
    slug: game.slug,
    title: game.title,
    image: getDemoGameImage(game),
    product_count: 1,
    min_price: 990,
  }));
}

export function getDemoAccounts(): DemoAccount[] {
  return demoGameDefinitions.map((game, index) => ({
    id: -100 - index,
    title: `Демо-аккаунт — ${game.title}`,
    price: 990,
    promo_discount_percent: 0,
    promo_expires_at: "",
    stock: 0,
    in_stock: false,
    type: "demo-account",
    game_key: game.slug,
    game_name: game.title,
    isDemo: true,
  }));
}

export function getDemoFeaturedCheats(): FeaturedCheat[] {
  const game = getGameDefinition("cs2");
  return [{
    id: -1,
    name: "Демо-чит",
    alias: "demo-cheat-cs2",
    game_title: game.title,
    image: getGameImage(game.slug, game.title) ?? null,
    price: 990,
    top: 0,
    hit: 0,
    undetected: 0,
    security_status: 0,
    feature_categories: [],
    isDemo: true,
  }];
}

export function getDemoItem(alias: string): DemoGameItem & {
  game_alias: string;
  game_title: string;
  status: number;
  systems: string;
  platforms: string;
  instruction: string;
  tariffs: {
    id: number;
    title: string;
    duration_days: number;
    price: number;
    old_price: null;
    sort_order: number;
  }[];
} {
  const slug = alias.startsWith("demo-cheat-")
    ? alias.slice("demo-cheat-".length)
    : "cs2";
  const game = getGameDefinition(slug);
  const image = getDemoGameImage(game);
  const name = "Демо-чит";

  return {
    id: -1,
    sort_order: 0,
    name,
    alias,
    text: "<p>Это демонстрационная карточка для просмотра каталога. Данные и цена приведены только как пример; оформление заказа недоступно.</p>",
    price: 990,
    image,
    gallery: image ? [{ type: "image", url: image, alt: name }] : [],
    feature_categories: [],
    top: 0,
    hit: 0,
    undetected: 0,
    security_status: 0,
    purchase_count: 0,
    last_purchase_at: null,
    promo_discount_percent: 0,
    promo_expires_at: "",
    isDemo: true,
    game_alias: game.slug,
    game_title: game.title,
    status: 0,
    systems: "Демонстрационные данные",
    platforms: "",
    instruction: "",
    tariffs: [{
      id: -1,
      title: "30 дней",
      duration_days: 30,
      price: 990,
      old_price: null,
      sort_order: 0,
    }],
  };
}

export function getDemoGamePage(slug: string) {
  const game = getGameDefinition(slug);
  const demoGame = getDemoGames().find((entry) => entry.slug === game.slug);
  const itemAlias = `demo-cheat-${game.slug}`;

  return {
    game: {
      id: demoGame?.id ?? -1,
      title: game.title,
      slug: game.slug,
      image: demoGame?.image,
      seo_noindex: true,
    },
    items: [{
      ...getDemoItem(itemAlias),
      game_alias: game.slug,
      game_title: game.title,
    }],
  };
}
