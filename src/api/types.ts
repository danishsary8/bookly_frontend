// Friendly names for the API types generated in schema.d.ts (npm run api:types).
import type { components } from "./schema";

type Schemas = components["schemas"];

export type Money = Schemas["Money"];
export type Riel = Schemas["Riel"];
export type Amount = Schemas["Amount"];
export type PageMeta = Schemas["PageMeta"];
export type PageLinks = Schemas["PageLinks"];

/** Reader rating: a public score the shop enters per book with its source (e.g. 4.3, "Goodreads"), shown until customers review. */
export type ReaderRating = { reader_rating?: number | string | null; reader_rating_source?: string | null };
/** Why a related book is listed (GET /books/{id}/related); "similar" is the AI meaning match. */
export type RecommendationReason = NonNullable<Schemas["BookCard"]["recommendation_reason"]>;
export type BookCard = Schemas["BookCard"] & ReaderRating & {
  match?: "meaning" | string | null;
};
export type BookDetail = Schemas["BookDetail"] & ReaderRating;
export type BookVariant = Schemas["Variant"];
export type BookFormat = BookVariant["format"];
export type Author = Schemas["Author"];
export type Category = Schemas["Category"];
export type CategoryNode = Schemas["CategoryNode"];
export type Publisher = Schemas["Publisher"];
export type Series = Schemas["Series"];
export type SeriesDetail = Schemas["SeriesDetail"];
export type SeriesBook = NonNullable<SeriesDetail["books"]>[number] & {
  is_owned?: boolean | null;
  is_in_cart?: boolean | null;
};
export type Review = Schemas["Review"];
export type OwnReview = Schemas["OwnReview"];
export type RatingSummary = Schemas["RatingSummary"];

export type Customer = Schemas["Customer"];
export type TokenResponse = Schemas["TokenResponse"];
export type Address = Schemas["Address"];
export type AddressInput = Schemas["AddressInput"];
export type Cart = Schemas["Cart"];
export type CartLine = NonNullable<Cart["items"]>[number];
export type CartIssue = Schemas["CartIssue"];
export type CouponCheck = Schemas["CouponCheck"];
export type CheckoutPreview = Schemas["CheckoutPreview"];
export type Order = Schemas["Order"];
export type OrderStatus = NonNullable<Order["status"]>;
export type OrderItem = NonNullable<Order["items"]>[number];
export type ReturnRequest = Schemas["Return"];
/** What an invoice or packing slip prints (KHR at the rate in force when the order was placed). */
export type OrderDocument = Schemas["OrderDocument"];
export type EstimatedDelivery = Schemas["EstimatedDelivery"];
export type DeliveryProvince = Schemas["DeliveryProvince"];
export type DeliveryOptionsData = Schemas["DeliveryOptionsData"];
export type UploadedMedia = Schemas["UploadedMedia"];

/** Laravel resource collection with pagination. */
export interface Paginated<T> {
  data: T[];
  links: PageLinks;
  meta: PageMeta;
}

/** Single resource wrapped in `data`. */
export interface Resource<T> {
  data: T;
}

export interface BookReviewsPage extends Paginated<Review> {
  meta: PageMeta & { rating_summary: RatingSummary };
}

export type WishlistReadingStatus = "want_to_read" | "reading" | "finished";

export interface WishlistCounts {
  all: number;
  want_to_read: number;
  reading: number;
  finished: number;
}

export interface WishlistBookCard extends BookCard {
  wishlist_status?: WishlistReadingStatus;
  wishlist_saved_at?: string;
  /** Lowest price when it was saved (null for older saves); see priceDropSince(). */
  wishlist_saved_price_usd?: string | null;
}

export interface WishlistPageData extends Paginated<WishlistBookCard> {
  meta: PageMeta & { counts?: WishlistCounts };
}

export interface LoginResponse extends TokenResponse {
  customer: Customer;
}

export interface MessageResponse {
  message: string;
}

export type StockAlert = Schemas["StockAlert"];

/** GET /orders/{id}/returnable-items */
export interface ReturnableItems {
  order_id: number;
  returnable_until: string | null;
  can_request_return: boolean;
  reason_unavailable: string | null;
  items: Array<{
    order_item_id: number;
    title: string | null;
    format: BookFormat;
    purchased_quantity: number;
    returnable_quantity: number;
  }>;
}

/** GET /search/suggest: what the header search box lists while typing. */
export type SearchSuggestions = Omit<Schemas["SearchSuggestions"], "books" | "categories"> & {
  books: BookCard[];
  categories: Array<Schemas["SearchSuggestions"]["categories"][number] & { name_km?: string | null; name_zh?: string | null }>;
};
export type SearchInsightRow = Schemas["SearchInsightRow"];
