<?php

return array (
  'quiz' => 
  array (
    'rate_limit_attempts' => 10,
    'rate_limit_window' => 1,
    'questions_required' => 10,
  ),
  'upload' => 
  array (
    'max_size_mb' => 100,
    'allowed_image_types' => 
    array (
      0 => 'jpg',
      1 => 'jpeg',
      2 => 'png',
      3 => 'webp',
    ),
    'allowed_video_types' => 
    array (
      0 => 'mp4',
      1 => 'webm',
      2 => 'mov',
    ),
    'allowed_audio_types' => 
    array (
      0 => 'mp3',
      1 => 'm4a',
      2 => 'wav',
      3 => 'ogg',
    ),
  ),
);
