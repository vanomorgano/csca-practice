'use strict';
if (window.top === window.self) {
  document.documentElement.style.removeProperty('visibility');
} else {
  window.location.replace('about:blank');
}
