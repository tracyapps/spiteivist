/*
  The Receipt's three buttons: Print, Copy the link, Share.
  They start hidden, so without JavaScript nobody sees buttons that do nothing.
  Nothing here stores or sends anything: the link is copied to your own clipboard, that's all.
*/
const box = document.querySelector('[data-share]');
if (box) {
  const status = box.querySelector('[role="status"]');
  const say = text => { status.textContent = ''; setTimeout(() => { status.textContent = text; }, 50); };
  box.hidden = false;

  // Print: the print styles (bottom of receipt.scss) print only the receipt and its sources
  box.querySelector('[data-print]')?.addEventListener('click', () => window.print());

  // Copy the link
  const copy = box.querySelector('[data-copy]');
  copy?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(copy.dataset.copy);
      say('Link copied. Go make someone mad.');
    } catch {
      say(`Couldn't copy it. Here's the link: ${copy.dataset.copy}`);
    }
  });

  // Share: only on devices that have a share sheet (mostly phones)
  const share = box.querySelector('[data-native-share]');
  if (share && navigator.share) {
    share.hidden = false;
    share.addEventListener('click', () => {
      navigator.share({ title: share.dataset.title, url: share.dataset.nativeShare }).catch(() => {});
    });
  }
}
