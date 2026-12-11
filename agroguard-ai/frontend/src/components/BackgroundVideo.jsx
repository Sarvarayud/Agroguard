import { useState } from "react";

// Real, free-to-use (Pexels License, no attribution required) looping vertical
// video of a herd of cows peacefully grazing in a green pasture - the closest
// real footage match to the requested "peaceful farm" scene, since true
// AI video generation (trees, a seated figure, birds, custom framing) isn't
// something this app can produce - only find/wire in real existing footage.
// Source: https://www.pexels.com/video/brown-and-white-cows-grazing-in-pasture-33421728/
const VIDEO_SRC = "https://videos.pexels.com/video-files/33421728/14225168_1440_2560_24fps.mp4";
const POSTER_SRC = "https://images.pexels.com/videos/33421728/pexels-photo-33421728.jpeg?auto=compress&w=1260&h=750&dpr=1";

export default function BackgroundVideo({ overlay = "rgba(15, 46, 25, 0.45)" }) {
  const [failed, setFailed] = useState(false);

  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", zIndex: 0 }}>
      {!failed ? (
        <video
          autoPlay
          muted
          loop
          playsInline
          poster={POSTER_SRC}
          onError={() => setFailed(true)}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        >
          <source src={VIDEO_SRC} type="video/mp4" />
        </video>
      ) : (
        <div style={{ width: "100%", height: "100%", background: "linear-gradient(160deg,#3fa64d 0%,#0e7a6b 55%,#1d5fd1 100%)" }} />
      )}
      <div style={{ position: "absolute", inset: 0, background: overlay }} />
    </div>
  );
}
