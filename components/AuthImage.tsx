/**
 * AuthImage — drop-in replacement for expo-image's <Image> that automatically
 * attaches the stored JWT Bearer token for any URL that belongs to our backend.
 *
 * Usage:
 *   import AuthImage from "@/components/AuthImage";
 *   <AuthImage source={{ uri: resolveUrl(avatarUrl) }} style={...} contentFit="cover" />
 */

import { IMAGE_URL_PREFIXES, TOKEN_KEY } from "@/api/config";
import { Image, type ImageProps } from "expo-image";
import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";

type AuthImageProps = Omit<ImageProps, "source"> & {
  source: { uri?: string | null } | null | undefined;
};

export default function AuthImage({ source, ...props }: AuthImageProps) {
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    SecureStore.getItemAsync(TOKEN_KEY).then(setToken);
  }, []);

  const uri = source?.uri ?? undefined;

  // Only add the auth header for backend media URLs
  const needsAuth = !!uri && IMAGE_URL_PREFIXES.some((prefix) => uri.startsWith(prefix));

  const resolvedSource =
    needsAuth && token
      ? { uri, headers: { Authorization: `Bearer ${token}` } }
      : { uri };

  return <Image source={resolvedSource} {...props} />;
}
