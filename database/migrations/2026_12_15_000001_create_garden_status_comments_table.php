<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('garden_status_comments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('garden_status_id')
                ->constrained('garden_statuses')
                ->cascadeOnDelete();
            $table->foreignId('user_id')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->string('author_name', 80);
            $table->string('body', 500);
            $table->boolean('is_admin_reply')->default(false);
            $table->timestamps();

            $table->index(['garden_status_id', 'created_at'], 'gsc_status_created_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('garden_status_comments');
    }
};
