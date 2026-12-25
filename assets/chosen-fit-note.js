/*
  Size help under the size picker (snippets/chosen-fit-note.liquid): shows the line for the
  selected colour and opens the size chart on the page instead of leaving it.
*/
if (!customElements.get('chosen-fit-note')) {
  customElements.define(
    'chosen-fit-note',
    class ChosenFitNote extends HTMLElement {
      connectedCallback() {
        this.productInfo = this.closest('product-info');
        this.link = this.querySelector('a');
        this.onLinkClick = this.openSizeChart.bind(this);
        this.link?.addEventListener('click', this.onLinkClick);

        this.unsubscribe = subscribe(PUB_SUB_EVENTS.variantChange, ({ data }) => {
          if (!data.variant || data.sectionId !== this.productInfo?.dataset.section) return;
          this.showColour(data.variant[this.dataset.option]);
        });
      }

      disconnectedCallback() {
        this.link?.removeEventListener('click', this.onLinkClick);
        this.unsubscribe?.();
      }

      showColour(colour) {
        this.querySelectorAll('[data-colour]').forEach((line) => {
          line.hidden = line.dataset.colour !== colour;
        });
      }

      openSizeChart(event) {
        const details = this.productInfo?.querySelector('.cs-size')?.closest('details');
        // Without the chart on the page, or for a new tab, follow the link to the size guide.
        if (!details || event.ctrlKey || event.metaKey || event.shiftKey) return;

        event.preventDefault();
        details.open = true;
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        details.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
        details.querySelector('summary').focus({ preventScroll: true });
      }
    }
  );
}
