import styles from "./UserAvatar.module.css";

/** Round profile picture, or the first letter of the name when there is none. */
export default function UserAvatar({ user, size = 32, className = "" }) {
  const name = user?.name || "Traveller";
  return (
    <span
      className={`${styles.avatar} ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
      aria-hidden
    >
      {user?.picture ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={user.picture} alt="" referrerPolicy="no-referrer" loading="lazy" />
      ) : (
        name.slice(0, 1).toUpperCase()
      )}
    </span>
  );
}
