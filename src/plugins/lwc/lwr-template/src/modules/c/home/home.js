import { LightningElement } from 'lwc';

export default class Home extends LightningElement {
  connectedCallback() {
    const params = new URLSearchParams(window.location.search);
    const namespace = params.get('namespace') || 'c';
    const component = params.get('component');

    if (component) {
      window.location.href = `/${namespace}/${component}`;
    }
  }
}

