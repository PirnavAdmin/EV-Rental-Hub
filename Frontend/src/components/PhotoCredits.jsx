import { PHOTO_CREDITS } from "../data/bikes";

export default function PhotoCredits() {
  return (
    <aside
      className="photo-credits"
      aria-label="Electric scooter photo credits"
    >
      <span>
        Representative photos; pictured models are not the demo fleet. Photo
        credits:
      </span>
      {PHOTO_CREDITS.map((photo) => (
        <span key={photo.model}>
          <a href={photo.source} target="_blank" rel="noreferrer">
            {photo.model}
          </a>
          {" by "}
          {photo.creator}
          {" · "}
          <a href={photo.licenseUrl} target="_blank" rel="noreferrer">
            {photo.license}
          </a>
        </span>
      ))}
    </aside>
  );
}
