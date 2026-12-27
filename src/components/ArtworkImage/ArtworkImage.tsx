import React, { useCallback, useState } from "react";
import "./ArtworkImage.css";
interface Props extends React.ImgHTMLAttributes<HTMLImageElement> {
  image: {
    imageLink: string;
    thumbLink?: string;
    smallLink?: string;
    imageWidth?: number;
    imageHeight?: number;
  };
  full?: boolean;
}
export default function ArtworkImage(props: Props) {
  // Reset only when the actual source changes, never in an effect after a cached load event.
  return (
    <ImageWithState
      key={JSON.stringify([
        props.image.imageLink,
        props.image.thumbLink,
        props.image.smallLink,
        !!props.full,
      ])}
      {...props}
    />
  );
}
function ImageWithState({ image, full = false, alt = "", ...props }: Props) {
  const [failed, setFailed] = useState(false),
    [fallback, setFallback] = useState(false),
    [loaded, setLoaded] = useState(false),
    [attempt, setAttempt] = useState(0);
  const inspectCachedImage = useCallback((node: HTMLImageElement | null) => {
    if (node?.complete && node.naturalWidth > 0) setLoaded(true);
  }, []);
  if (failed)
    return (
      <div className="art-image-error" role="status">
        Image unavailable.{" "}
        <button
          type="button"
          onClick={() => {
            setFailed(false);
            setFallback(false);
            setLoaded(false);
            setAttempt((value) => value + 1);
          }}
        >
          Retry image
        </button>
      </div>
    );
  const optimized = !full && !fallback && image.thumbLink;
  return (
    <img
      {...props}
      ref={inspectCachedImage}
      key={attempt + ":" + !!optimized}
      alt={alt}
      style={{
        ...props.style,
        ...(!loaded
          ? {
              aspectRatio:
                image.imageWidth && image.imageHeight
                  ? image.imageWidth + " / " + image.imageHeight
                  : "4 / 5",
              minHeight: 180,
            }
          : {}),
      }}
      src={optimized ? image.thumbLink : image.imageLink}
      srcSet={
        optimized && image.smallLink
          ? image.smallLink + " 360w, " + image.thumbLink + " 720w"
          : undefined
      }
      sizes={
        optimized
          ? "(max-width:600px) 100vw, (max-width:1000px) 50vw, 33vw"
          : undefined
      }
      loading={props.loading || (full ? "eager" : "lazy")}
      decoding="async"
      width={image.imageWidth}
      height={image.imageHeight}
      className={[
        "art-image",
        loaded ? "is-loaded" : "",
        props.className || "",
      ].join(" ")}
      onLoad={(event) => {
        setLoaded(true);
        props.onLoad?.(event);
      }}
      onError={(event) => {
        setLoaded(false);
        optimized ? setFallback(true) : setFailed(true);
        props.onError?.(event);
      }}
    />
  );
}
