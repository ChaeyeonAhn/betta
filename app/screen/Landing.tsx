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
        <h1>Betta</h1>
        <p className={styles.line}>find your social media self</p>
        <div className={styles.qrCard}>
          <img src="/qr-code.svg" alt="QR code to join Betta on your phone" width={66} height={66} />
        </div>
        <p className={styles.scan}>scan with your phone to join</p>
      </div>
    </section>
  );
}
