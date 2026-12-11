import React from 'react';
import {useLanguage} from './i18n.jsx';
import {HomeTeaser} from './HomeTeaser.jsx';

/** "Te acompañamos en cada paso": the teaser video in a phone over a gradient, with the prototype's elements around it (HomeTeaser). */
export function HomeSupport() {
  const {t} = useLanguage();
  return <section className="home-support" aria-label={t('Te acompañamos en cada paso')}>
    <HomeTeaser/>
  </section>;
}
