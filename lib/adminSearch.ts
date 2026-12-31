import connectDB from "@/lib/mongodb";
import { Category, Product, SubCategory } from "@/app/models/product";
import ProjectModel from "@/app/models/Projects";
import BlogsModel from "@/app/models/Blogs";
import NewsModel from "@/app/models/News";
import ServiceModel from "@/app/models/Services";
import type { AdminSearchItem } from "@/app/types/search";

const BASE = "/4dm1n-br1ght0n";
const DESCRIPTION_LIMIT = 140;

const clean = (value?: unknown) =>
  (typeof value === "string" ? value : "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\\n/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

const short = (value?: unknown) => {
  const text = clean(value);
  return text.length > DESCRIPTION_LIMIT
    ? `${text.slice(0, DESCRIPTION_LIMIT).trimEnd()}…`
    : text;
};

const joined = (...values: unknown[]) =>
  values.map(clean).filter(Boolean).join(" ");

const safe = async <T>(load: () => Promise<T>): Promise<T | null> => {
  try {
    return await load();
  } catch {
    return null;
  }
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Doc = Record<string, any>;

const page = (
  title: string,
  href: string,
  description: string,
  keywords?: string,
): AdminSearchItem => ({ title, description, type: "Page", href, keywords });

const PAGES: AdminSearchItem[] = [
  page("Dashboard", BASE, "Overview", "home start"),
  page("Home", `${BASE}/home`, "Pages · Home page", "landing banner hero"),
  page("About", `${BASE}/about`, "Pages · About page", "company story"),
  page("Sustainability", `${BASE}/sustainability`, "Pages · Sustainability page"),
  page("Technology", `${BASE}/technology`, "Pages · Technology page"),
  page("Design Philosophy", `${BASE}/design-philosophy`, "Pages · Design Philosophy page"),
  page("Services", `${BASE}/services`, "Pages · Service list"),
  page("Products Master", `${BASE}/products/main`, "Products · Categories, specifications, icons, configurations", "master specs icons configurations parameters import export csv"),
  page("Projects Main Page", `${BASE}/projects/main`, "Projects · Main page"),
  page("Project List", `${BASE}/projects/list`, "Projects · All projects", "regions sectors"),
  page("Blogs Main Page", `${BASE}/blogs/main`, "Blogs · Main page"),
  page("Blog List", `${BASE}/blogs/list`, "Blogs · All posts", "topics articles"),
  page("News Main Page", `${BASE}/news/main`, "News · Main page"),
  page("News List", `${BASE}/news/list`, "News · All articles", "topics press"),
  page("Digital Catalogue", `${BASE}/digital-catalogue`, "Engagement · Catalogue page", "flipbook download pdf"),
  page("Catalogue Requests", `${BASE}/digital-catalogue/requests`, "Engagement · Catalogue download requests", "submissions leads"),
  page("Contact", `${BASE}/contact`, "Engagement · Contact page"),
  page("Enquiries", `${BASE}/contact/enquiries`, "Engagement · Contact form submissions", "messages leads form"),
  page("Header & Footer", `${BASE}/header-footer`, "Site · Navigation, footer links", "menu navigation social"),
  page("Settings", `${BASE}/settings`, "Site · Account and site settings", "password account datasheet"),
];

export async function getAdminSearchIndex(): Promise<AdminSearchItem[]> {
  await connectDB();

  const [categories, subCategories, products, projects, blogs, news, services] =
    await Promise.all([
      safe(() => Category.find({}, { title: 1, slug: 1 }).lean<Doc[]>()),
      safe(() => SubCategory.find({}, { title: 1 }).lean<Doc[]>()),
      safe(() =>
        Product.find(
          {},
          {
            title: 1,
            slug: 1,
            isHidden: 1,
            category: 1,
            subCategory: 1,
            productCode: 1,
            thumbImage: 1,
            "variants.code": 1,
            "variants.label": 1,
            "accessories.code": 1,
          },
        )
          .sort({ order: 1, _id: -1 })
          .lean<Doc[]>(),
      ),
      safe(() =>
        ProjectModel.findOne(
          {},
          { "projects._id": 1, "projects.title": 1, "projects.slug": 1, "projects.isHidden": 1, "projects.thumbImage": 1, "projects.region": 1, "projects.sector": 1, regions: 1, sectors: 1 },
        ).lean<Doc>(),
      ),
      safe(() =>
        BlogsModel.findOne(
          {},
          { "blogs._id": 1, "blogs.title": 1, "blogs.slug": 1, "blogs.isHidden": 1, "blogs.thumbImage": 1, "blogs.topic": 1, "blogs.content": 1, topics: 1 },
        ).lean<Doc>(),
      ),
      safe(() =>
        NewsModel.findOne(
          {},
          { "news._id": 1, "news.title": 1, "news.slug": 1, "news.isHidden": 1, "news.thumbImage": 1, "news.topic": 1, "news.content": 1, topics: 1 },
        ).lean<Doc>(),
      ),
      safe(() =>
        ServiceModel.find({}, { name: 1, slug: 1, isHidden: 1, "seo.metaDescription": 1, "homePageSection.description": 1 }).lean<Doc[]>(),
      ),
    ]);

  const items: AdminSearchItem[] = [...PAGES];

  const categoryById = new Map((categories ?? []).map((c) => [String(c._id), c]));
  const subCategoryById = new Map((subCategories ?? []).map((s) => [String(s._id), clean(s.title)]));

  for (const category of categories ?? []) {
    items.push(
      page(
        `${clean(category.title)} Products`,
        `${BASE}/products/${category.slug}`,
        `Products · ${clean(category.title)} product list`,
        clean(category.slug),
      ),
    );
  }

  for (const product of products ?? []) {
    const category = categoryById.get(String(product.category));
    if (!category?.slug) continue;
    const subCategory = subCategoryById.get(String(product.subCategory)) ?? "";
    const variants = (product.variants ?? []) as Doc[];
    const codes = [
      product.productCode,
      ...variants.map((v) => v.code),
      ...((product.accessories ?? []) as Doc[]).map((a) => a.code),
    ]
      .map(clean)
      .filter(Boolean);
    items.push({
      title: clean(product.title),
      description: [clean(category.title), subCategory, clean(product.productCode)]
        .filter(Boolean)
        .join(" · "),
      type: "Product",
      href: `${BASE}/products/${category.slug}/${product._id}`,
      keywords: joined(product.slug, category.title, subCategory),
      codes: [...new Set(codes)],
      image: clean(product.thumbImage) || undefined,
      isHidden: Boolean(product.isHidden),
    });
  }

  const regionById = new Map(((projects?.regions ?? []) as Doc[]).map((r) => [String(r._id), clean(r.title)]));
  const sectorById = new Map(((projects?.sectors ?? []) as Doc[]).map((s) => [String(s._id), clean(s.title)]));
  for (const item of (projects?.projects ?? []) as Doc[]) {
    const region = regionById.get(String(item.region)) ?? "";
    const sectors = ((item.sector ?? []) as unknown[]).map((id) => sectorById.get(String(id))).filter(Boolean);
    items.push({
      title: clean(item.title),
      description: [region, ...sectors].filter(Boolean).join(" · "),
      type: "Project",
      href: `${BASE}/projects/${item._id}`,
      keywords: clean(item.slug),
      image: clean(item.thumbImage) || undefined,
      isHidden: Boolean(item.isHidden),
    });
  }

  const articles = (doc: Doc | null, list: string, type: "Blog" | "News", path: string) => {
    const topicById = new Map(((doc?.topics ?? []) as Doc[]).map((t) => [String(t._id), clean(t.title)]));
    for (const item of (doc?.[list] ?? []) as Doc[]) {
      items.push({
        title: clean(item.title),
        description: short(item.content),
        type,
        href: `${BASE}/${path}/${item._id}`,
        keywords: joined(item.slug, topicById.get(String(item.topic))),
        image: clean(item.thumbImage) || undefined,
        isHidden: Boolean(item.isHidden),
      });
    }
  };
  articles(blogs, "blogs", "Blog", "blogs");
  articles(news, "news", "News", "news");

  for (const item of services ?? []) {
    items.push({
      title: clean(item.name),
      description: short(item.seo?.metaDescription || item.homePageSection?.description),
      type: "Service",
      href: `${BASE}/services/${item._id}`,
      keywords: clean(item.slug),
      isHidden: Boolean(item.isHidden),
    });
  }

  return items.filter((item) => item.title);
}
