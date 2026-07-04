import textIcon from "../assets/icons/text.svg";

export default function EmptyState({
  title = "Paste text to get started",
  description = "Add your own text, or switch to Upload Image to extract text from a photo.",
}) {
  return (
    <div className="empty-state" role="status">
      <div className="empty-state__icon" aria-hidden="true">
        <img src={textIcon} alt="" />
      </div>
      <p className="empty-state__title">{title}</p>
      <p className="empty-state__desc">{description}</p>
    </div>
  );
}