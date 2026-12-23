<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('private_chat_tracks')) {
            Schema::create('private_chat_tracks', function (Blueprint $table) {
                $table->id();
                $table->string('title', 200);
                $table->string('artist', 140)->nullable();
                $table->string('source_type', 24)->default('upload'); // upload | url | youtube
                $table->string('file_path', 500)->nullable();
                $table->string('mime_type', 120)->nullable();
                $table->unsignedBigInteger('file_size')->nullable();
                $table->string('external_url', 1000)->nullable();
                $table->string('added_by_role', 20)->default('admin');
                $table->string('added_by_name', 100)->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('private_chat_tracks');
    }
};
