// Branded types: een WorkspaceId is een string, maar een gewone string is geen WorkspaceId.
declare const brand: unique symbol;
export type Brand<T, B extends string> = T & { readonly [brand]: B };
