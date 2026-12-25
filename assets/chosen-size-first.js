/*
  Size first: the theme preselects the first available size, so nobody notices
  when they never picked one. Until the visitor picks a size themselves, no size
  looks selected and both buy buttons ask for it instead of adding to the cart.

  Also drives the sticky buy bar on phones (snippets/chosen-buy-bar.liquid).
*/
if (!customElements.get('chosen-buy-bar')) {
  customElements.define(
    'chosen-buy-bar',
    class ChosenBuyBar extends HTMLElement {
      connectedCallback() {
        this.productInfo = document.getElementById(`MainProduct-${this.dataset.section}`);
        this.form = document.getElementById(`product-form-${this.dataset.section}`);
        this.submitButton = document.getElementById(`ProductSubmitButton-${this.dataset.section}`);
        this.barButton = this.querySelector('button');
        if (!this.productInfo || !this.form || !this.submitButton || !this.sizeInputs.length) return;

        this.abortController = new AbortController();
        const { signal } = this.abortController;

        this.sizeChosen = false;
        this.soldOut = this.submitButton.hasAttribute('disabled');

        // The preselected size fires no change event when tapped, so listen for the click as well.
        this.productInfo.addEventListener('click', this.onSizeInput.bind(this), { signal });
        this.productInfo.addEventListener('change', this.onSizeInput.bind(this), { signal });
        this.productInfo.addEventListener(
          'keydown',
          (event) => {
            if (event.key === ' ') this.onSizeInput(event);
          },
          { signal }
        );

        // Capture phase, so this runs before the submit handler in product-form.js.
        this.productInfo.addEventListener(
          'submit',
          (event) => {
            if (event.target !== this.form || this.sizeChosen || !this.anySizeAvailable) return;
            event.preventDefault();
            event.stopPropagation();
            this.goToSizes();
          },
          { capture: true, signal }
        );

        this.barButton.addEventListener(
          'click',
          () => {
            if (this.sizeChosen) this.form.requestSubmit(this.submitButton);
            else this.goToSizes();
          },
          { signal }
        );

        this.unsubscribers = [
          subscribe(PUB_SUB_EVENTS.variantChange, ({ data }) => this.onVariantChange(data)),
          subscribe(PUB_SUB_EVENTS.cartError, () => {
            if (this.classList.contains('is-visible')) this.form.scrollIntoView({ block: 'center' });
          }),
        ];

        this.visibilityObserver = new IntersectionObserver(([entry]) => {
          this.classList.toggle('is-visible', !entry.isIntersecting);
        });
        this.visibilityObserver.observe(this.submitButton);

        this.loadingObserver = new MutationObserver(() => {
          this.classList.toggle('is-loading', this.submitButton.classList.contains('loading'));
        });
        this.loadingObserver.observe(this.submitButton, { attributes: true, attributeFilter: ['class'] });

        document.body.classList.add('has-chosen-buy-bar');
        this.hidden = false;
        this.render();
      }

      disconnectedCallback() {
        this.abortController?.abort();
        this.unsubscribers?.forEach((unsubscribe) => unsubscribe());
        this.visibilityObserver?.disconnect();
        this.loadingObserver?.disconnect();
        document.body.classList.remove('has-chosen-buy-bar');
      }

      // Looked up every time: product-info.js replaces the picker on each option change
      // and keeps the old one, hidden, right behind the new one for a moment.
      get sizeInputs() {
        const picker = this.productInfo.querySelector('variant-selects');
        return picker ? [...picker.querySelectorAll('.product-form__input--pill input[type="radio"]')] : [];
      }

      get anySizeAvailable() {
        return this.sizeInputs.some((input) => !input.classList.contains('disabled'));
      }

      onSizeInput(event) {
        if (this.sizeChosen || !this.sizeInputs.includes(event.target)) return;
        this.sizeChosen = true;
        this.render();
      }

      onVariantChange({ sectionId, html, variant }) {
        if (sectionId !== this.dataset.section) return;
        this.soldOut = !variant.available;

        const source = html.querySelector('chosen-buy-bar');
        ['price', 'variant'].forEach((part) => {
          const next = source?.querySelector(`[data-${part}]`);
          if (next) this.querySelector(`[data-${part}]`).textContent = next.textContent;
        });
        this.render();
      }

      goToSizes() {
        const inputs = this.sizeInputs;
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        inputs[0].closest('fieldset').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
        (inputs.find((input) => input.checked) || inputs[0]).focus({ preventScroll: true });
      }

      render() {
        const { chooseSize, addToCart } = this.dataset;
        const { soldOut: soldOutText, addToCart: addToCartLong } = window.variantStrings;
        const askForSize = !this.sizeChosen && this.anySizeAvailable;
        const disabled = !askForSize && this.soldOut;

        this.productInfo.toggleAttribute('data-size-pending', askForSize);

        this.submitButton.toggleAttribute('disabled', disabled);
        this.submitButton.querySelector('span').textContent = askForSize
          ? chooseSize
          : disabled
            ? soldOutText
            : addToCartLong;

        this.barButton.disabled = disabled;
        this.barButton.textContent = askForSize ? chooseSize : disabled ? soldOutText : addToCart;
        this.querySelector('[data-shipping]').hidden = !askForSize;
        this.querySelector('[data-variant]').hidden = askForSize;
      }
    }
  );
}
