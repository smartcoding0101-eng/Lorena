<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('private_chat_push_subscriptions')) {
            Schema::create('private_chat_push_subscriptions', function (Blueprint $table) {
                $table->id();
                $table->string('role', 16)->index(); // admin | guest
                $table->string('endpoint_hash', 64)->unique();
                $table->text('endpoint');
                $table->text('public_key');
                $table->string('auth_token', 255);
                $table->string('content_encoding', 40)->default('aes128gcm');
                $table->string('user_agent', 255)->nullable();
                $table->timestamp('last_notified_at')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('private_chat_push_subscriptions');
    }
};
