import type { Metadata } from "next";
import { absoluteUrl, SITE_NAME, SITE_URL } from "./config";
import { excerpt } from "@/shared/format";
import type { PublicPost, PublicProfile } from "@/shared/types";

/** Chuẩn hóa `?page=` từ searchParams. */
export function pageParam(value: string | string[] | undefined): number {
  const n = Math.floor(Number(Array.isArray(value) ? value[0] : value));
  return Number.isFinite(n) && n > 1 ? n : 1;
}

export const NOINDEX: Metadata["robots"] = { index: false, follow: false, googleBot: { index: false, follow: false } };

export function postTitle(post: PublicPost) {
  const lead = excerpt(post.content.split("\n")[0] || "", 60);
  return lead ? `${post.author.displayName}: “${lead}”` : `Bài viết của ${post.author.displayName}`;
}

export function postDescription(post: PublicPost) {
  const text = excerpt(post.content, 155);
  return text || `Xem bài viết của ${post.author.displayName} trên ${SITE_NAME}.`;
}

export const profileUrl = (username: string) => absoluteUrl(`/@${username}`);

/** <script type="application/ld+json"> — escape "<" để không thoát khỏi thẻ script. */
export function jsonLd(data: unknown) {
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}

function personLd(author: PublicPost["author"]) {
  return {
    "@type": "Person",
    name: author.displayName,
    ...(author.username ? { alternateName: `@${author.username}`, url: profileUrl(author.username) } : {}),
    ...(author.avatarUrl ? { image: author.avatarUrl } : {}),
  };
}

export function postJsonLd(post: PublicPost, url: string) {
  return {
    "@context": "https://schema.org",
    "@type": "SocialMediaPosting",
    "@id": url,
    url,
    mainEntityOfPage: url,
    headline: postTitle(post).slice(0, 110),
    articleBody: post.content,
    datePublished: post.createdAt,
    dateModified: post.updatedAt,
    author: personLd(post.author),
    ...(post.mediaUrl ? { image: [post.mediaUrl] } : {}),
    ...(post.hashtags.length ? { keywords: post.hashtags.join(", ") } : {}),
    ...(post.sharedPost && !post.sharedPost.unavailable
      ? { sharedContent: { "@type": "SocialMediaPosting", url: absoluteUrl(`/p/${post.sharedPost.path}`), author: personLd(post.sharedPost.author) } }
      : {}),
    interactionStatistic: [
      { "@type": "InteractionCounter", interactionType: "https://schema.org/LikeAction", userInteractionCount: post.reactionCount },
      { "@type": "InteractionCounter", interactionType: "https://schema.org/CommentAction", userInteractionCount: post.commentCount },
    ],
    commentCount: post.commentCount,
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_URL },
  };
}

export function profileJsonLd(profile: PublicProfile) {
  const url = profileUrl(profile.username || "");
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "@id": url,
    url,
    mainEntity: {
      "@type": "Person",
      name: profile.displayName,
      alternateName: `@${profile.username}`,
      identifier: String(profile.userId),
      url,
      ...(profile.avatarUrl ? { image: profile.avatarUrl } : {}),
      interactionStatistic: { "@type": "InteractionCounter", interactionType: "https://schema.org/WriteAction", userInteractionCount: profile.postCount },
    },
  };
}

export function breadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, item: absoluteUrl(item.path) })),
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: SITE_URL,
    inLanguage: "vi-VN",
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/explore?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}
