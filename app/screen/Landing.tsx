import styles from "./Landing.module.css";

export function Landing({ diving, onDiveEnd }: { diving: boolean; onDiveEnd: () => void }) {
  return (
    <section
      className={styles.landing}
      data-diving={diving}
      onAnimationEnd={(event) => {
        // The DOM clock completes the entry even without a WebGL context.
        if (diving && event.target === event.currentTarget) onDiveEnd();
      }}
    >
      <div className={styles.air} aria-hidden />
      <div className={styles.invitation}>
        <div className={styles.card}>
          <p className={styles.bar}>find your social media self</p>
          <img src="/qr-code.svg" alt="QR code to join Betta on your phone" width={99} height={99} />
          <p className={styles.bar}>scan with your phone to join</p>
        </div>
      </div>
    </section>
  );
}
