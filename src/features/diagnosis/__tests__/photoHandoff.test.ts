import { beforeEach, describe, expect, it } from '@jest/globals';

import {
  clearPhotoHandoff,
  peekPhotoHandoff,
  putPhotoHandoff,
  type PhotoHandoff,
} from '../photoHandoff';

describe('photoHandoff', () => {
  beforeEach(() => {
    clearPhotoHandoff();
  });

  it('returns null initially', () => {
    expect(peekPhotoHandoff()).toBeNull();
  });

  it('returns the same handoff on repeated peeks without clearing it', () => {
    const handoff: PhotoHandoff = {
      source: 'camera',
      photos: [{ uri: 'file:///photo-1.jpg', width: 1080, height: 1080 }],
    };

    putPhotoHandoff(handoff);

    expect(peekPhotoHandoff()).toEqual(handoff);
    expect(peekPhotoHandoff()).toEqual(handoff);
  });

  it('replaces the pending handoff when put is called again', () => {
    const first: PhotoHandoff = {
      source: 'camera',
      photos: [{ uri: 'file:///first.jpg', width: 800, height: 600 }],
    };
    const second: PhotoHandoff = {
      source: 'gallery',
      photos: [
        { uri: 'file:///second-1.jpg', width: 1200, height: 900 },
        { uri: 'file:///second-2.jpg', width: 1200, height: 900 },
      ],
    };

    putPhotoHandoff(first);
    putPhotoHandoff(second);

    expect(peekPhotoHandoff()).toEqual(second);
  });

  it('returns null again after clear', () => {
    putPhotoHandoff({
      source: 'gallery',
      photos: [{ uri: 'file:///photo.jpg', width: 640, height: 480 }],
    });

    clearPhotoHandoff();

    expect(peekPhotoHandoff()).toBeNull();
  });
});
