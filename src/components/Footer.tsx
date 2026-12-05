import { Lock } from 'lucide-react';

interface FooterProps {
  onOpenAdmin: () => void;
}

export function Footer({ onOpenAdmin }: FooterProps) {
  return (
    <footer className="site-footer">
      <div className="shell footer-grid">
        <div>
          <p className="footer-warm">你不是一个人。</p>
          <div className="footer-helplines">
            <div>全国统一心理援助热线：<strong>12356</strong></div>
            <div>希望24热线：<strong>400-161-9995</strong></div>
            <div>如果你正处在危险之中，请立即拨打 110 / 120。</div>
          </div>
        </div>

        <div className="footer-credits">
          <div>
            Inspired by{' '}
            <a
              href="https://github.com/willdphan/willphan-skills"
              target="_blank"
              rel="noreferrer"
            >
              willdphan/willphan-skills
            </a>{' '}
            &amp;{' '}
            <a href="https://www.inspora.design/" target="_blank" rel="noreferrer">
              inspora.design
            </a>
          </div>
          <div>
            Source on{' '}
            <a
              href="https://github.com/HaizhuAI/exhale"
              target="_blank"
              rel="noreferrer"
            >
              GitHub (HaizhuAI/exhale)
            </a>
          </div>
          <div>EXHALE · 呼出 — ALL AUDIO &amp; DATA PROCESSED LOCALLY</div>
          <div>
            <button
              type="button"
              className="footer-admin-btn"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
              onClick={onOpenAdmin}
              aria-label="打开管理员歌单控制台"
              data-cursor="hover"
            >
              <Lock size={11} strokeWidth={1.5} />
              <span>管理员入口</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
